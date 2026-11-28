import random

LIMITE_SEGURO_RECURSION = 700


def generar_codigo_aleatorio(codigos_existentes):
    existentes = set(codigos_existentes)
    for _ in range(500):
        candidato = f"AX-{random.randint(1000, 9999)}"
        if candidato not in existentes:
            return candidato
    while True:
        candidato = f"AX-{random.randint(10000, 99999)}"
        if candidato not in existentes:
            return candidato


def ordenar_fichas_burbuja(fichas):
    copia = list(fichas)
    n = len(copia)
    for i in range(n):
        intercambio = False
        for j in range(0, n - i - 1):
            if copia[j]["nombre"].lower() > copia[j + 1]["nombre"].lower():
                copia[j], copia[j + 1] = copia[j + 1], copia[j]
                intercambio = True
        if not intercambio:
            break
    return copia


def ordenar_fichas_seleccion_costo(fichas, ascendente=False):
    copia = list(fichas)
    n = len(copia)
    for i in range(n):
        indice_extremo = i
        for j in range(i + 1, n):
            costo_j = float(copia[j]["costo"])
            costo_ext = float(copia[indice_extremo]["costo"])
            if ascendente:
                if costo_j < costo_ext:
                    indice_extremo = j
            else:
                if costo_j > costo_ext:
                    indice_extremo = j
        if indice_extremo != i:
            copia[i], copia[indice_extremo] = copia[indice_extremo], copia[i]
    return copia


def ordenar_citas_burbuja(citas):
    copia = list(citas)
    n = len(copia)
    for i in range(n):
        intercambio = False
        for j in range(0, n - i - 1):
            clave_a = (copia[j]["fecha"], copia[j]["hora"])
            clave_b = (copia[j + 1]["fecha"], copia[j + 1]["hora"])
            if clave_a > clave_b:
                copia[j], copia[j + 1] = copia[j + 1], copia[j]
                intercambio = True
        if not intercambio:
            break
    return copia


def _buscar_recursivo_interno(fichas, criterio, valor_norm, indice):
    if indice >= len(fichas):
        return []
    actual = fichas[indice]
    coincide = False
    if criterio == "nombre":
        coincide = valor_norm in actual["nombre"].lower()
    elif criterio == "dni":
        coincide = valor_norm in actual["dni"].lower()
    elif criterio == "codigo":
        coincide = valor_norm in actual["codigo"].lower()
    resto = _buscar_recursivo_interno(fichas, criterio, valor_norm, indice + 1)
    return ([actual] + resto) if coincide else resto


def buscar_fichas_recursivo(fichas, criterio, valor):
    valor_norm = valor.strip().lower()
    if not valor_norm:
        return []
    if len(fichas) <= LIMITE_SEGURO_RECURSION:
        return _buscar_recursivo_interno(fichas, criterio, valor_norm, 0)
    resultados = []
    for ficha in fichas:
        if criterio == "nombre" and valor_norm in ficha["nombre"].lower():
            resultados.append(ficha)
        elif criterio == "dni" and valor_norm in ficha["dni"].lower():
            resultados.append(ficha)
        elif criterio == "codigo" and valor_norm in ficha["codigo"].lower():
            resultados.append(ficha)
    return resultados


def _sumar_costos_recursivo_interno(fichas, indice):
    if indice >= len(fichas):
        return 0.0
    return float(fichas[indice]["costo"]) + _sumar_costos_recursivo_interno(fichas, indice + 1)


def sumar_ingresos_recursivo(fichas):
    if not fichas:
        return 0.0
    if len(fichas) <= LIMITE_SEGURO_RECURSION:
        return round(_sumar_costos_recursivo_interno(fichas, 0), 2)
    return round(sum(float(f["costo"]) for f in fichas), 2)


def sumar_ingresos_iterativo(fichas):
    total = 0.0
    for ficha in fichas:
        total += float(ficha["costo"])
    return round(total, 2)