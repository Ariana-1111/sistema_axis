from datetime import datetime
import hashlib
import hmac
import re

USUARIOS_VALIDOS = ("clinica axis", "cesar")
CLAVE_OBJETIVO_HASH = hashlib.sha256("!:L5bA.mp#g+)rc".encode("utf-8")).hexdigest()
ESTADOS_CITA_VALIDOS = ("Pendiente", "Atendida", "Cancelada")
MAX_TEXTO_LARGO = 450

COSTO_DIAGNOSTICO_FIJO = 40.0
COSTO_POR_TERAPIA = 45.0


def calcular_costo_total(cantidad_terapias):
    return round(COSTO_DIAGNOSTICO_FIJO + (int(cantidad_terapias) * COSTO_POR_TERAPIA), 2)


def limpiar_cadena(valor, max_len=120):
    if not isinstance(valor, str):
        return ""
    if any(ord(c) < 32 and c not in ("\n", "\t") for c in valor):
        return ""
    texto = " ".join(valor.strip().split())
    if len(texto) > max_len:
        return ""
    return texto


def verificar_credenciales(usuario, clave):
    if not isinstance(usuario, str) or not isinstance(clave, str):
        return False
    if len(usuario) > 60 or len(clave) > 60:
        return False
    usuario_norm = " ".join(usuario.strip().split()).lower()
    if usuario_norm not in USUARIOS_VALIDOS:
        return False
    clave_hash = hashlib.sha256(clave.encode("utf-8")).hexdigest()
    return hmac.compare_digest(clave_hash, CLAVE_OBJETIVO_HASH)


def validar_dni(dni):
    limpio = limpiar_cadena(str(dni) if dni is not None else "", 12)
    if len(limpio) == 8 and limpio.isascii() and limpio.isdecimal():
        return limpio
    return None


def validar_telefono(telefono):
    limpio = limpiar_cadena(str(telefono) if telefono is not None else "", 12)
    if len(limpio) == 9 and limpio.isascii() and limpio.isdecimal() and limpio.startswith("9"):
        return limpio
    return None


def validar_nombre_persona(nombre):
    limpio = limpiar_cadena(str(nombre) if nombre is not None else "", 80)
    if len(limpio) < 3:
        return None
    if not all(c.isalpha() or c in " .'-" for c in limpio):
        return None
    if "--" in limpio or sum(1 for c in limpio if c.isalpha()) < 2:
        return None
    return limpio.title()


def validar_entero_rango(valor, minimo, maximo):
    try:
        if isinstance(valor, bool):
            return None
        numero = int(str(valor).strip())
    except (ValueError, TypeError):
        return None
    if minimo <= numero <= maximo:
        return numero
    return None


def validar_flotante_rango(valor, minimo, maximo):
    try:
        if isinstance(valor, bool):
            return None
        texto = str(valor).strip().replace(",", ".")
        numero = float(texto)
    except (ValueError, TypeError):
        return None
    if numero != numero:
        return None
    if minimo <= numero <= maximo:
        return round(numero, 2)
    return None


def validar_texto_clinico(valor, obligatorio=True, valor_defecto="Sin observaciones adicionales.", max_len=MAX_TEXTO_LARGO):
    if isinstance(valor, list):
        elementos = [limpiar_cadena(str(item), 80) for item in valor if limpiar_cadena(str(item), 80)]
        texto = ", ".join(elementos)
    else:
        texto = limpiar_cadena(str(valor) if valor is not None else "", max_len)
    if not texto:
        return None if obligatorio else valor_defecto
    if len(texto) > max_len:
        return None
    if re.search(r"[<>]", texto):
        return None
    return texto


def validar_codigo_ficha(codigo):
    limpio = limpiar_cadena(str(codigo) if codigo is not None else "", 12).upper()
    if re.fullmatch(r"AX-\d{4,5}", limpio):
        return limpio
    return None


def validar_fecha_iso(fecha_texto):
    limpio = limpiar_cadena(str(fecha_texto) if fecha_texto is not None else "", 10)
    try:
        fecha_obj = datetime.strptime(limpio, "%Y-%m-%d")
    except ValueError:
        return None
    if not (2020 <= fecha_obj.year <= 2100):
        return None
    return fecha_obj.strftime("%Y-%m-%d")


def validar_hora_24(hora_texto):
    limpio = limpiar_cadena(str(hora_texto) if hora_texto is not None else "", 5)
    try:
        hora_obj = datetime.strptime(limpio, "%H:%M")
    except ValueError:
        return None
    return hora_obj.strftime("%H:%M")


def validar_payload_ficha(datos):
    if not isinstance(datos, dict):
        return None, "Formato de datos invalido."

    nombre = validar_nombre_persona(datos.get("nombre"))
    if not nombre:
        return None, "Nombre invalido. Use solo letras y espacios."

    dni = validar_dni(datos.get("dni"))
    if not dni:
        return None, "DNI invalido. Debe tener exactamente 8 digitos numericos."

    edad = validar_entero_rango(datos.get("edad"), 1, 110)
    if edad is None:
        return None, "Edad invalida. Ingrese un numero entero entre 1 y 110."

    telefono = validar_telefono(datos.get("telefono"))
    if not telefono:
        return None, "Telefono invalido. Debe tener 9 digitos e iniciar con 9."

    peso = validar_flotante_rango(datos.get("peso"), 10.0, 250.0)
    if peso is None:
        return None, "Peso invalido. Ingrese un valor en kg entre 10 y 250."

    talla = validar_flotante_rango(datos.get("talla"), 0.50, 2.30)
    if talla is None:
        return None, "Talla invalida. Ingrese un valor en metros entre 0.50 y 2.30."

    enfermedades = validar_texto_clinico(datos.get("enfermedades"), obligatorio=True, max_len=350)
    if not enfermedades:
        return None, "Seleccione al menos una enfermedad o marque NA."

    dolores = validar_texto_clinico(datos.get("dolores"), obligatorio=True, max_len=350)
    if not dolores:
        return None, "Seleccione al menos una zona de dolor o marque NA."

    diagnostico = validar_texto_clinico(datos.get("diagnostico"), obligatorio=True, max_len=400)
    if not diagnostico:
        return None, "Seleccione al menos un diagnostico de columna o marque NA."

    cantidad_terapias = validar_entero_rango(datos.get("terapias"), 1, 20)
    if cantidad_terapias is None:
        return None, "Cantidad de terapias invalida. Ingrese un numero entero entre 1 y 20."

    costo = calcular_costo_total(cantidad_terapias)

    observaciones = validar_texto_clinico(
        datos.get("observaciones"),
        obligatorio=False,
        valor_defecto="Sin observaciones adicionales.",
        max_len=400,
    )
    if observaciones is None:
        return None, "Observaciones invalidas."

    return {
        "nombre": nombre,
        "dni": dni,
        "edad": edad,
        "telefono": telefono,
        "direccion": "Cajamarca",
        "peso": peso,
        "talla": talla,
        "enfermedades": enfermedades,
        "dolores": dolores,
        "diagnostico": diagnostico,
        "terapias": str(cantidad_terapias),
        "costo": costo,
        "observaciones": observaciones,
    }, None


def validar_payload_cita(datos):
    if not isinstance(datos, dict):
        return None, "Formato de cita invalido."

    paciente = validar_nombre_persona(datos.get("paciente"))
    if not paciente:
        return None, "Nombre de paciente invalido."

    dni_raw = limpiar_cadena(str(datos.get("dni", "")), 12)
    dni = validar_dni(dni_raw) if dni_raw else "00000000"
    if not dni:
        return None, "El DNI debe tener exactamente 8 digitos."

    tel_raw = limpiar_cadena(str(datos.get("telefono", "")), 12)
    telefono = validar_telefono(tel_raw) if tel_raw else "900000000"
    if not telefono:
        return None, "El telefono debe tener 9 digitos e iniciar con 9."

    fecha = validar_fecha_iso(datos.get("fecha"))
    if not fecha:
        return None, "Seleccione una fecha valida."

    hora = validar_hora_24(datos.get("hora"))
    if not hora:
        return None, "Seleccione una hora valida."

    motivo = validar_texto_clinico(
        datos.get("motivo"),
        obligatorio=False,
        valor_defecto="Sesion quiropractica",
        max_len=160,
    )
    if motivo is None:
        return None, "Motivo invalido."

    estado = limpiar_cadena(str(datos.get("estado", "Pendiente")), 20)
    if estado not in ESTADOS_CITA_VALIDOS:
        estado = "Pendiente"

    return {
        "paciente": paciente,
        "dni": dni,
        "telefono": telefono,
        "fecha": fecha,
        "hora": hora,
        "motivo": motivo,
        "estado": estado,
    }, None