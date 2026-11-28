from datetime import datetime, timedelta
import json
import os
from urllib.error import URLError
from urllib.request import Request, urlopen

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RUTA_CACHE_CLIMA = os.path.join(BASE_DIR, "data", "cache_clima_cajamarca.json")
URL_OPEN_METEO = (
    "https://api.open-meteo.com/v1/forecast"
    "?latitude=-7.1638&longitude=-78.5003&current_weather=true&timezone=America/Lima"
)

DESCRIPCIONES_WMO = {
    0: "Cielo despejado",
    1: "Mayormente despejado",
    2: "Parcialmente nublado",
    3: "Nublado",
    45: "Neblina",
    48: "Neblina densa",
    51: "Llovizna ligera",
    53: "Llovizna moderada",
    61: "Lluvia ligera",
    63: "Lluvia moderada",
    65: "Lluvia intensa",
    80: "Chubascos ligeros",
    95: "Tormenta electrica",
}


def obtener_clima_cajamarca():
    ahora = datetime.now()
    if os.path.isfile(RUTA_CACHE_CLIMA):
        try:
            with open(RUTA_CACHE_CLIMA, "r", encoding="utf-8") as archivo:
                cache = json.load(archivo)
            marca = datetime.fromisoformat(cache.get("actualizado", "2000-01-01T00:00:00"))
            if ahora - marca < timedelta(minutes=30):
                return cache
        except (OSError, ValueError, KeyError):
            pass

    solicitud = Request(
        URL_OPEN_METEO,
        headers={"User-Agent": "AxisQuiropractica-LocalApp/2.0", "Accept": "application/json"},
    )
    try:
        with urlopen(solicitud, timeout=4) as respuesta:
            datos = json.loads(respuesta.read().decode("utf-8"))
        actual = datos.get("current_weather", {})
        codigo_wmo = int(actual.get("weathercode", 2))
        resultado = {
            "ciudad": "Cajamarca",
            "temperatura": actual.get("temperature", 17.0),
            "viento": actual.get("windspeed", 8.0),
            "descripcion": DESCRIPCIONES_WMO.get(codigo_wmo, "Clima andino templado"),
            "origen": "Open-Meteo API",
            "actualizado": ahora.isoformat(timespec="seconds"),
        }
        try:
            with open(RUTA_CACHE_CLIMA, "w", encoding="utf-8") as archivo:
                json.dump(resultado, archivo, indent=2)
        except OSError:
            pass
        return resultado
    except (URLError, TimeoutError, ValueError, OSError):
        return {
            "ciudad": "Cajamarca",
            "temperatura": 16.5,
            "viento": 9.0,
            "descripcion": "Clima templado (modo sin conexion)",
            "origen": "Respaldo local",
            "actualizado": ahora.isoformat(timespec="seconds"),
        }