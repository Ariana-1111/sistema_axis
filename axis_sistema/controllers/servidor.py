import csv
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import io
import json
import mimetypes
import os
import secrets
import sqlite3
import time
from urllib.parse import parse_qs, unquote, urlparse

from data.base_datos import (
    actualizar_estado_cita_db,
    actualizar_ficha_db,
    crear_cita_db,
    crear_ficha_db,
    eliminar_cita_db,
    eliminar_ficha_db,
    listar_citas_db,
    listar_fichas_db,
    obtener_resumen_certificados_db,
    registrar_certificado_db,
    registrar_log,
)
from services.algoritmos import (
    buscar_fichas_recursivo,
    ordenar_citas_burbuja,
    ordenar_fichas_burbuja,
    ordenar_fichas_seleccion_costo,
    sumar_ingresos_iterativo,
    sumar_ingresos_recursivo,
)
from services.clima_api import obtener_clima_cajamarca
from services.validaciones import (
    ESTADOS_CITA_VALIDOS,
    limpiar_cadena,
    validar_codigo_ficha,
    validar_payload_cita,
    validar_payload_ficha,
    verificar_credenciales,
)

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VIEWS_DIR = os.path.join(BASE_DIR, "views")
ASSETS_DIR = os.path.join(BASE_DIR, "assets")
MAX_BODY_BYTES = 100000

SESIONES_ACTIVAS = {}
INTENTOS_FALLIDOS = {}


def _generar_pdf_plantilla_nativo():
    lineas = [
        ("BT /F2 18 Tf 150 760 Td (CERTIFICADO QUIROPRACTICO) Tj ET"),
        ("BT /F2 14 Tf 268 738 Td (AXIS) Tj ET"),
        ("BT /F1 11 Tf 60 695 Td (Nombre: _______________________________________________________) Tj ET"),
        ("BT /F1 11 Tf 60 668 Td (DNI: ____________________    Edad: ____________________________) Tj ET"),
        ("BT /F1 11 Tf 60 641 Td (Peso: ___________________    Talla: ___________________________) Tj ET"),
        ("BT /F1 11 Tf 60 614 Td (Telefono: _____________________________________________________) Tj ET"),
        ("BT /F2 11 Tf 60 568 Td (Evaluacion Clinica y Diagnostico:) Tj ET"),
        ("BT /F1 11 Tf 60 544 Td (_______________________________________________________________) Tj ET"),
        ("BT /F1 11 Tf 60 520 Td (_______________________________________________________________) Tj ET"),
        ("BT /F2 11 Tf 60 474 Td (Tratamiento y Recomendaciones:) Tj ET"),
        ("BT /F1 11 Tf 60 450 Td (_______________________________________________________________) Tj ET"),
        ("BT /F1 11 Tf 60 426 Td (_______________________________________________________________) Tj ET"),
        ("BT /F1 11 Tf 60 365 Td (Lugar y fecha: Cajamarca - Peru, ____ de ____________ de 20____) Tj ET"),
        ("BT /F1 11 Tf 195 255 Td (______________________________________) Tj ET"),
        ("BT /F2 11 Tf 218 237 Td (Dr. Cesar Luis Cholan Munoz) Tj ET"),
        ("BT /F1 11 Tf 262 220 Td (Quiropractico) Tj ET"),
    ]
    stream = "\n".join(lineas).encode("latin-1")

    objetos = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
        (
            b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] "
            b"/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj\n"
        ),
        b"4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
        b"5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj\n",
        (
            f"6 0 obj << /Length {len(stream)} >> stream\n".encode("ascii")
            + stream
            + b"\nendstream endobj\n"
        ),
    ]

    salida = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objetos:
        offsets.append(len(salida))
        salida.extend(obj)

    pos_xref = len(salida)
    salida.extend(f"xref\n0 {len(offsets)}\n".encode("ascii"))
    salida.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        salida.extend(f"{off:010d} 00000 n \n".encode("ascii"))

    salida.extend(
        (
            f"trailer << /Size {len(offsets)} /Root 1 0 R >>\n"
            f"startxref\n{pos_xref}\n%%EOF\n"
        ).encode("ascii")
    )
    return bytes(salida)


def _obtener_bytes_pdf_plantilla():
    if os.path.isdir(ASSETS_DIR):
        pdfs = [
            nombre
            for nombre in sorted(os.listdir(ASSETS_DIR))
            if nombre.lower().endswith(".pdf")
        ]
        pdfs.sort(key=lambda n: (0 if "certificado" in n.lower() else 1, n.lower()))
        for nombre in pdfs:
            ruta = os.path.join(ASSETS_DIR, nombre)
            try:
                with open(ruta, "rb") as archivo:
                    datos = archivo.read()
                if datos.startswith(b"%PDF"):
                    return datos
            except OSError:
                continue
    return _generar_pdf_plantilla_nativo()


class AxisRequestHandler(BaseHTTPRequestHandler):
    def log_message(self, format_str, *args):
        return

    def _enviar_json(self, estado, payload):
        cuerpo = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(estado)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(cuerpo)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(cuerpo)

    def _enviar_archivo(self, ruta, tipo_mime=None):
        if not os.path.isfile(ruta):
            self._enviar_json(404, {"error": "Recurso no encontrado."})
            return
        try:
            with open(ruta, "rb") as archivo:
                datos = archivo.read()
        except OSError:
            self._enviar_json(500, {"error": "No se pudo leer el recurso."})
            return
        if not tipo_mime:
            tipo_mime, _ = mimetypes.guess_type(ruta)
            tipo_mime = tipo_mime or "application/octet-stream"
        self.send_response(200)
        self.send_header("Content-Type", tipo_mime)
        self.send_header("Content-Length", str(len(datos)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(datos)

    def _enviar_pdf_bytes(self, datos, nombre_archivo="CERTIFICADO_QUIROPRACTICO.pdf"):
        self.send_response(200)
        self.send_header("Content-Type", "application/pdf")
        self.send_header("Content-Length", str(len(datos)))
        self.send_header("Accept-Ranges", "none")
        self.send_header("Cache-Control", "private, max-age=60")
        self.send_header("Content-Disposition", f'inline; filename="{nombre_archivo}"')
        self.end_headers()
        self.wfile.write(datos)

    def _leer_json(self):
        try:
            largo = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return None
        if largo <= 0 or largo > MAX_BODY_BYTES:
            return None
        try:
            crudo = self.rfile.read(largo).decode("utf-8")
            return json.loads(crudo)
        except (UnicodeDecodeError, json.JSONDecodeError, OSError):
            return None

    def _obtener_token(self, query_params):
        token_header = self.headers.get("X-Axis-Token", "").strip()
        if token_header:
            return token_header
        tokens_q = query_params.get("token", [])
        return tokens_q[0].strip() if tokens_q else ""

    def _requiere_sesion(self, query_params):
        token = self._obtener_token(query_params)
        if not token or token not in SESIONES_ACTIVAS:
            self._enviar_json(401, {"error": "Sesion no valida o expirada."})
            return None
        return SESIONES_ACTIVAS[token]

    def _servir_estatico_seguro(self, directorio_base, nombre_relativo):
        limpio = os.path.normpath(unquote(nombre_relativo)).lstrip("\\/")
        ruta_final = os.path.abspath(os.path.join(directorio_base, limpio))
        if not ruta_final.startswith(os.path.abspath(directorio_base)):
            self._enviar_json(403, {"error": "Acceso denegado."})
            return
        self._enviar_archivo(ruta_final)

    def do_GET(self):
        parsed = urlparse(self.path)
        ruta = parsed.path
        params = parse_qs(parsed.query)

        try:
            if ruta == "/" or ruta == "/index.html":
                self._enviar_archivo(os.path.join(VIEWS_DIR, "index.html"), "text/html; charset=utf-8")
                return
            if ruta in ("/styles.css", "/app.js", "/holograma3d.js"):
                self._servir_estatico_seguro(VIEWS_DIR, ruta.lstrip("/"))
                return
            if ruta.startswith("/assets/"):
                self._servir_estatico_seguro(ASSETS_DIR, ruta[len("/assets/"):])
                return

            if not ruta.startswith("/api/"):
                self._enviar_json(404, {"error": "Ruta no encontrada."})
                return

            if self._requiere_sesion(params) is None:
                return

            if ruta == "/api/resumen":
                ahora = datetime.now()
                hoy_iso = ahora.strftime("%Y-%m-%d")
                mes_actual = ahora.strftime("%Y-%m")
                fichas = listar_fichas_db()
                citas = ordenar_citas_burbuja(listar_citas_db())
                citas_hoy = [c for c in citas if c["fecha"] == hoy_iso]
                citas_futuras = [c for c in citas if c["fecha"] >= hoy_iso]
                fichas_mes = [f for f in fichas if f["fecha_registro"].startswith(mes_actual)]
                ingresos_mes = sumar_ingresos_recursivo(fichas_mes)
                ingresos_total = sumar_ingresos_recursivo(fichas)
                certificados = obtener_resumen_certificados_db()
                self._enviar_json(
                    200,
                    {
                        "fecha_actual": hoy_iso,
                        "mes_actual": mes_actual,
                        "citas_hoy": citas_hoy,
                        "citas_proximas_total": len(citas_futuras),
                        "ingresos_mes": ingresos_mes,
                        "ingresos_total": ingresos_total,
                        "total_fichas": len(fichas),
                        "fichas_mes": len(fichas_mes),
                        "certificados_semana": certificados["total_semana"],
                    },
                )
                return

            if ruta == "/api/clima":
                self._enviar_json(200, obtener_clima_cajamarca())
                return

            if ruta == "/api/citas":
                citas = ordenar_citas_burbuja(listar_citas_db())
                self._enviar_json(200, {"citas": citas})
                return

            if ruta == "/api/fichas":
                orden = params.get("orden", ["recientes"])[0]
                fichas = listar_fichas_db()
                if orden == "alfabetico":
                    fichas = ordenar_fichas_burbuja(fichas)
                elif orden in ("costo", "costo_desc"):
                    fichas = ordenar_fichas_seleccion_costo(fichas, ascendente=False)
                elif orden == "costo_asc":
                    fichas = ordenar_fichas_seleccion_costo(fichas, ascendente=True)
                self._enviar_json(200, {"fichas": fichas, "total": len(fichas)})
                return

            if ruta == "/api/fichas/buscar":
                criterio = params.get("criterio", ["nombre"])[0].lower()
                valor = limpiar_cadena(params.get("q", [""])[0], 80)
                if criterio not in ("nombre", "dni", "codigo"):
                    self._enviar_json(400, {"error": "Criterio de busqueda no valido."})
                    return
                if not valor:
                    self._enviar_json(400, {"error": "Ingrese un dato valido para buscar."})
                    return
                fichas = listar_fichas_db()
                encontradas = buscar_fichas_recursivo(fichas, criterio, valor)
                self._enviar_json(200, {"fichas": encontradas, "total": len(encontradas)})
                return

            if ruta == "/api/ingresos":
                ahora = datetime.now()
                mes_actual = ahora.strftime("%Y-%m")
                fichas = listar_fichas_db()
                fichas_mes = [f for f in fichas if f["fecha_registro"].startswith(mes_actual)]
                mes_rec = sumar_ingresos_recursivo(fichas_mes)
                mes_ite = sumar_ingresos_iterativo(fichas_mes)
                tot_rec = sumar_ingresos_recursivo(fichas)
                tot_ite = sumar_ingresos_iterativo(fichas)
                self._enviar_json(
                    200,
                    {
                        "mes_actual": mes_actual,
                        "ingresos_mes": mes_rec,
                        "ingresos_total": tot_rec,
                        "cantidad_mes": len(fichas_mes),
                        "cantidad_total": len(fichas),
                        "verificacion_equivalencia": (mes_rec == mes_ite and tot_rec == tot_ite),
                        "historial": fichas,
                    },
                )
                return

            if ruta == "/api/certificados":
                self._enviar_json(200, obtener_resumen_certificados_db())
                return

            if ruta == "/api/certificado-plantilla":
                datos_pdf = _obtener_bytes_pdf_plantilla()
                registrar_certificado_db("PLANTILLA_PDF", "Apertura de plantilla PDF")
                self._enviar_pdf_bytes(datos_pdf, "CERTIFICADO_QUIROPRACTICO.pdf")
                return

            if ruta == "/api/exportar-csv":
                fichas = listar_fichas_db()
                buffer = io.StringIO()
                escritor = csv.writer(buffer)
                escritor.writerow([
                    "Codigo", "Nombre", "DNI", "Edad", "Telefono",
                    "Peso", "Talla", "Enfermedades", "Dolores", "Diagnostico",
                    "Terapias", "Costo", "Observaciones", "FechaRegistro",
                ])
                for f in fichas:
                    escritor.writerow([
                        f["codigo"], f["nombre"], f["dni"], f["edad"], f["telefono"],
                        f["peso"], f["talla"], f["enfermedades"], f["dolores"],
                        f["diagnostico"], f["terapias"], f["costo"],
                        f["observaciones"], f["fecha_registro"],
                    ])
                contenido = ("\ufeff" + buffer.getvalue()).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/csv; charset=utf-8")
                self.send_header("Content-Disposition", 'attachment; filename="fichas_axis.csv"')
                self.send_header("Content-Length", str(len(contenido)))
                self.end_headers()
                self.wfile.write(contenido)
                registrar_log("EXPORTAR_CSV", f"{len(fichas)} registros exportados")
                return

            self._enviar_json(404, {"error": "Endpoint no encontrado."})
        except sqlite3.Error:
            self._enviar_json(500, {"error": "Error al consultar la base de datos local."})
        except Exception:
            self._enviar_json(500, {"error": "Error interno controlado en el servidor."})

    def do_POST(self):
        parsed = urlparse(self.path)
        ruta = parsed.path
        params = parse_qs(parsed.query)

        try:
            if ruta == "/api/login":
                ip = self.client_address[0]
                registro_ip = INTENTOS_FALLIDOS.get(ip, {"intentos": 0, "bloqueo_hasta": 0})
                ahora_ts = time.time()
                if ahora_ts < registro_ip["bloqueo_hasta"]:
                    restante = int(registro_ip["bloqueo_hasta"] - ahora_ts) + 1
                    self._enviar_json(429, {"error": f"Demasiados intentos. Espere {restante} segundos."})
                    return

                datos = self._leer_json()
                if not isinstance(datos, dict):
                    self._enviar_json(400, {"error": "Complete usuario y contrasena."})
                    return

                usuario = datos.get("usuario", "")
                clave = datos.get("clave", "")
                if not verificar_credenciales(usuario, clave):
                    registro_ip["intentos"] += 1
                    if registro_ip["intentos"] >= 5:
                        registro_ip["bloqueo_hasta"] = ahora_ts + 15
                        registro_ip["intentos"] = 0
                    INTENTOS_FALLIDOS[ip] = registro_ip
                    registrar_log("LOGIN_FALLIDO", f"Usuario intentado: {limpiar_cadena(str(usuario), 40)}")
                    self._enviar_json(401, {"error": "Usuario o contrasena incorrectos."})
                    return

                INTENTOS_FALLIDOS.pop(ip, None)
                token = secrets.token_hex(32)
                usuario_limpio = " ".join(usuario.strip().split()).lower()
                SESIONES_ACTIVAS[token] = usuario_limpio
                registrar_log("LOGIN_OK", usuario_limpio)
                self._enviar_json(200, {"token": token, "usuario": usuario_limpio})
                return

            if ruta == "/api/logout":
                token = self._obtener_token(params)
                usuario = SESIONES_ACTIVAS.pop(token, None)
                if usuario:
                    registrar_log("LOGOUT", usuario)
                self._enviar_json(200, {"ok": True})
                return

            if self._requiere_sesion(params) is None:
                return

            datos = self._leer_json()
            if datos is None:
                self._enviar_json(400, {"error": "Cuerpo JSON vacio o invalido."})
                return

            if ruta == "/api/fichas":
                validados, error = validar_payload_ficha(datos)
                if error:
                    self._enviar_json(400, {"error": error})
                    return
                ficha = crear_ficha_db(validados)
                self._enviar_json(201, {"ficha": ficha, "mensaje": f"Ficha {ficha['codigo']} registrada."})
                return

            if ruta == "/api/citas":
                validados, error = validar_payload_cita(datos)
                if error:
                    self._enviar_json(400, {"error": error})
                    return
                cita = crear_cita_db(validados)
                self._enviar_json(201, {"cita": cita, "mensaje": "Cita programada correctamente."})
                return

            if ruta == "/api/certificados/registrar":
                tipo = limpiar_cadena(str(datos.get("tipo", "CERTIFICADO_PACIENTE")), 40) or "CERTIFICADO_PACIENTE"
                detalle = limpiar_cadena(str(datos.get("detalle", "Generacion de certificado")), 120)
                resumen = registrar_certificado_db(tipo, detalle)
                self._enviar_json(201, resumen)
                return

            self._enviar_json(404, {"error": "Endpoint no encontrado."})
        except sqlite3.Error:
            self._enviar_json(500, {"error": "No se pudo guardar en la base de datos."})
        except Exception:
            self._enviar_json(500, {"error": "Error interno controlado al procesar la solicitud."})

    def do_PUT(self):
        parsed = urlparse(self.path)
        ruta = parsed.path
        params = parse_qs(parsed.query)

        try:
            if self._requiere_sesion(params) is None:
                return

            datos = self._leer_json()
            if datos is None:
                self._enviar_json(400, {"error": "Datos invalidos."})
                return

            if ruta.startswith("/api/fichas/"):
                codigo = validar_codigo_ficha(ruta[len("/api/fichas/"):])
                if not codigo:
                    self._enviar_json(400, {"error": "Codigo de ficha invalido."})
                    return
                validados, error = validar_payload_ficha(datos)
                if error:
                    self._enviar_json(400, {"error": error})
                    return
                ficha = actualizar_ficha_db(codigo, validados)
                if not ficha:
                    self._enviar_json(404, {"error": "Ficha no encontrada."})
                    return
                self._enviar_json(200, {"ficha": ficha, "mensaje": f"Ficha {codigo} actualizada."})
                return

            if ruta.startswith("/api/citas/"):
                texto_id = ruta[len("/api/citas/"):]
                if not texto_id.isdecimal():
                    self._enviar_json(400, {"error": "ID de cita invalido."})
                    return
                estado = limpiar_cadena(str(datos.get("estado", "")), 20)
                if estado not in ESTADOS_CITA_VALIDOS:
                    self._enviar_json(400, {"error": "Estado de cita no valido."})
                    return
                if not actualizar_estado_cita_db(int(texto_id), estado):
                    self._enviar_json(404, {"error": "Cita no encontrada."})
                    return
                self._enviar_json(200, {"ok": True})
                return

            self._enviar_json(404, {"error": "Endpoint no encontrado."})
        except sqlite3.Error:
            self._enviar_json(500, {"error": "Error al actualizar en la base de datos."})
        except Exception:
            self._enviar_json(500, {"error": "Error interno controlado al actualizar."})

    def do_DELETE(self):
        parsed = urlparse(self.path)
        ruta = parsed.path
        params = parse_qs(parsed.query)

        try:
            if self._requiere_sesion(params) is None:
                return

            if ruta.startswith("/api/fichas/"):
                codigo = validar_codigo_ficha(ruta[len("/api/fichas/"):])
                if not codigo:
                    self._enviar_json(400, {"error": "Codigo de ficha invalido."})
                    return
                if not eliminar_ficha_db(codigo):
                    self._enviar_json(404, {"error": "Ficha no encontrada."})
                    return
                self._enviar_json(200, {"ok": True, "mensaje": f"Ficha {codigo} eliminada."})
                return

            if ruta.startswith("/api/citas/"):
                texto_id = ruta[len("/api/citas/"):]
                if not texto_id.isdecimal():
                    self._enviar_json(400, {"error": "ID de cita invalido."})
                    return
                if not eliminar_cita_db(int(texto_id)):
                    self._enviar_json(404, {"error": "Cita no encontrada."})
                    return
                self._enviar_json(200, {"ok": True})
                return

            self._enviar_json(404, {"error": "Endpoint no encontrado."})
        except sqlite3.Error:
            self._enviar_json(500, {"error": "Error al eliminar en la base de datos."})
        except Exception:
            self._enviar_json(500, {"error": "Error interno controlado al eliminar."})


def iniciar_servidor(host="127.0.0.1", puerto=5050):
    servidor = ThreadingHTTPServer((host, puerto), AxisRequestHandler)
    return servidor