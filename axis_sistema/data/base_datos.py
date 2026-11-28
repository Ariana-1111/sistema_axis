from datetime import datetime
import os
import sqlite3

from services.algoritmos import generar_codigo_aleatorio

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RUTA_DB = os.path.join(BASE_DIR, "data", "axis_clinica.db")
RUTA_LOG = os.path.join(BASE_DIR, "data", "operaciones.log")


def conectar():
    conexion = sqlite3.connect(RUTA_DB, timeout=10)
    conexion.row_factory = sqlite3.Row
    return conexion


def registrar_log(accion, detalle):
    marca = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    try:
        with open(RUTA_LOG, "a", encoding="utf-8") as archivo:
            archivo.write(f"{marca} | {accion} | {detalle}\n")
    except OSError:
        pass


def inicializar_base_datos():
    os.makedirs(os.path.dirname(RUTA_DB), exist_ok=True)
    with conectar() as con:
        con.execute(
            """
            CREATE TABLE IF NOT EXISTS fichas (
                codigo TEXT PRIMARY KEY,
                dni TEXT NOT NULL CHECK (length(dni) = 8),
                nombre TEXT NOT NULL,
                edad INTEGER NOT NULL CHECK (edad >= 1 AND edad <= 120),
                telefono TEXT NOT NULL CHECK (length(telefono) = 9),
                direccion TEXT NOT NULL,
                peso REAL NOT NULL CHECK (peso > 0 AND peso <= 350),
                talla REAL NOT NULL CHECK (talla >= 0.4 AND talla <= 2.5),
                enfermedades TEXT NOT NULL,
                dolores TEXT NOT NULL,
                diagnostico TEXT NOT NULL,
                terapias TEXT NOT NULL,
                costo REAL NOT NULL CHECK (costo >= 0),
                observaciones TEXT NOT NULL,
                fecha_registro TEXT NOT NULL
            )
            """
        )
        con.execute(
            """
            CREATE TABLE IF NOT EXISTS citas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                paciente TEXT NOT NULL,
                dni TEXT NOT NULL,
                telefono TEXT NOT NULL,
                fecha TEXT NOT NULL,
                hora TEXT NOT NULL,
                motivo TEXT NOT NULL,
                estado TEXT NOT NULL CHECK (estado IN ('Pendiente', 'Atendida', 'Cancelada'))
            )
            """
        )
        con.execute(
            """
            CREATE TABLE IF NOT EXISTS certificados_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tipo TEXT NOT NULL,
                detalle TEXT NOT NULL,
                fecha_hora TEXT NOT NULL,
                semana_iso TEXT NOT NULL
            )
            """
        )
        con.commit()


def listar_fichas_db():
    with conectar() as con:
        filas = con.execute("SELECT * FROM fichas ORDER BY fecha_registro DESC").fetchall()
        return [dict(fila) for fila in filas]


def obtener_ficha_por_codigo_db(codigo):
    with conectar() as con:
        fila = con.execute("SELECT * FROM fichas WHERE codigo = ?", (codigo,)).fetchone()
        return dict(fila) if fila else None


def crear_ficha_db(datos_validados):
    with conectar() as con:
        existentes = [r["codigo"] for r in con.execute("SELECT codigo FROM fichas").fetchall()]
        codigo = generar_codigo_aleatorio(existentes)
        fecha_registro = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        con.execute(
            """
            INSERT INTO fichas (
                codigo, dni, nombre, edad, telefono, direccion, peso, talla,
                enfermedades, dolores, diagnostico, terapias, costo, observaciones, fecha_registro
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                codigo,
                datos_validados["dni"],
                datos_validados["nombre"],
                datos_validados["edad"],
                datos_validados["telefono"],
                datos_validados["direccion"],
                datos_validados["peso"],
                datos_validados["talla"],
                datos_validados["enfermedades"],
                datos_validados["dolores"],
                datos_validados["diagnostico"],
                datos_validados["terapias"],
                datos_validados["costo"],
                datos_validados["observaciones"],
                fecha_registro,
            ),
        )
        con.commit()
    registrar_log("CREAR_FICHA", f"{codigo} | DNI {datos_validados['dni']} | {datos_validados['nombre']}")
    return obtener_ficha_por_codigo_db(codigo)


def actualizar_ficha_db(codigo, datos_validados):
    with conectar() as con:
        cursor = con.execute(
            """
            UPDATE fichas SET
                dni = ?, nombre = ?, edad = ?, telefono = ?, direccion = ?,
                peso = ?, talla = ?, enfermedades = ?, dolores = ?,
                diagnostico = ?, terapias = ?, costo = ?, observaciones = ?
            WHERE codigo = ?
            """,
            (
                datos_validados["dni"],
                datos_validados["nombre"],
                datos_validados["edad"],
                datos_validados["telefono"],
                datos_validados["direccion"],
                datos_validados["peso"],
                datos_validados["talla"],
                datos_validados["enfermedades"],
                datos_validados["dolores"],
                datos_validados["diagnostico"],
                datos_validados["terapias"],
                datos_validados["costo"],
                datos_validados["observaciones"],
                codigo,
            ),
        )
        con.commit()
        if cursor.rowcount == 0:
            return None
    registrar_log("EDITAR_FICHA", f"{codigo} | {datos_validados['nombre']}")
    return obtener_ficha_por_codigo_db(codigo)


def eliminar_ficha_db(codigo):
    with conectar() as con:
        cursor = con.execute("DELETE FROM fichas WHERE codigo = ?", (codigo,))
        con.commit()
        eliminada = cursor.rowcount > 0
    if eliminada:
        registrar_log("ELIMINAR_FICHA", codigo)
    return eliminada


def listar_citas_db():
    with conectar() as con:
        filas = con.execute("SELECT * FROM citas").fetchall()
        return [dict(fila) for fila in filas]


def crear_cita_db(datos_validados):
    with conectar() as con:
        cursor = con.execute(
            """
            INSERT INTO citas (paciente, dni, telefono, fecha, hora, motivo, estado)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                datos_validados["paciente"],
                datos_validados["dni"],
                datos_validados["telefono"],
                datos_validados["fecha"],
                datos_validados["hora"],
                datos_validados["motivo"],
                datos_validados["estado"],
            ),
        )
        cita_id = cursor.lastrowid
        con.commit()
        fila = con.execute("SELECT * FROM citas WHERE id = ?", (cita_id,)).fetchone()
    registrar_log(
        "CREAR_CITA",
        f"ID {cita_id} | {datos_validados['paciente']} | {datos_validados['fecha']} {datos_validados['hora']}",
    )
    return dict(fila)


def actualizar_estado_cita_db(cita_id, nuevo_estado):
    with conectar() as con:
        cursor = con.execute("UPDATE citas SET estado = ? WHERE id = ?", (nuevo_estado, cita_id))
        con.commit()
        ok = cursor.rowcount > 0
    if ok:
        registrar_log("ESTADO_CITA", f"ID {cita_id} -> {nuevo_estado}")
    return ok


def eliminar_cita_db(cita_id):
    with conectar() as con:
        cursor = con.execute("DELETE FROM citas WHERE id = ?", (cita_id,))
        con.commit()
        ok = cursor.rowcount > 0
    if ok:
        registrar_log("ELIMINAR_CITA", f"ID {cita_id}")
    return ok


def registrar_certificado_db(tipo, detalle):
    ahora = datetime.now()
    anio, semana, _ = ahora.isocalendar()
    semana_iso = f"{anio}-W{semana:02d}"
    fecha_hora = ahora.strftime("%Y-%m-%d %H:%M:%S")
    with conectar() as con:
        con.execute(
            """
            INSERT INTO certificados_log (tipo, detalle, fecha_hora, semana_iso)
            VALUES (?, ?, ?, ?)
            """,
            (tipo, detalle, fecha_hora, semana_iso),
        )
        con.commit()
    registrar_log("CERTIFICADO", f"{tipo} | {detalle}")
    return obtener_resumen_certificados_db()


def obtener_resumen_certificados_db():
    ahora = datetime.now()
    anio, semana, _ = ahora.isocalendar()
    semana_iso = f"{anio}-W{semana:02d}"
    with conectar() as con:
        conteo = con.execute(
            "SELECT COUNT(*) FROM certificados_log WHERE semana_iso = ?",
            (semana_iso,),
        ).fetchone()[0]
        recientes = con.execute(
            "SELECT id, tipo, detalle, fecha_hora FROM certificados_log ORDER BY id DESC LIMIT 12"
        ).fetchall()
    return {
        "semana_iso": semana_iso,
        "total_semana": conteo,
        "recientes": [dict(r) for r in recientes],
    }