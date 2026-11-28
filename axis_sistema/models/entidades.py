class FichaClinica:
    def __init__(
        self,
        codigo,
        dni,
        nombre,
        edad,
        telefono,
        direccion,
        peso,
        talla,
        enfermedades,
        dolores,
        diagnostico,
        terapias,
        costo,
        observaciones,
        fecha_registro,
    ):
        self._codigo = str(codigo)
        self._dni = str(dni)
        self._nombre = str(nombre)
        self._edad = int(edad)
        self._telefono = str(telefono)
        self._direccion = str(direccion)
        self._peso = float(peso)
        self._talla = float(talla)
        self._enfermedades = str(enfermedades)
        self._dolores = str(dolores)
        self._diagnostico = str(diagnostico)
        self._terapias = str(terapias)
        self._costo = round(float(costo), 2)
        self._observaciones = str(observaciones)
        self._fecha_registro = str(fecha_registro)

    @property
    def codigo(self):
        return self._codigo

    @property
    def costo(self):
        return self._costo

    def a_diccionario(self):
        return {
            "codigo": self._codigo,
            "dni": self._dni,
            "nombre": self._nombre,
            "edad": self._edad,
            "telefono": self._telefono,
            "direccion": self._direccion,
            "peso": self._peso,
            "talla": self._talla,
            "enfermedades": self._enfermedades,
            "dolores": self._dolores,
            "diagnostico": self._diagnostico,
            "terapias": self._terapias,
            "costo": self._costo,
            "observaciones": self._observaciones,
            "fecha_registro": self._fecha_registro,
        }


class CitaMedica:
    def __init__(self, cita_id, paciente, dni, telefono, fecha, hora, motivo, estado):
        self._id = cita_id
        self._paciente = str(paciente)
        self._dni = str(dni)
        self._telefono = str(telefono)
        self._fecha = str(fecha)
        self._hora = str(hora)
        self._motivo = str(motivo)
        self._estado = str(estado)

    def a_diccionario(self):
        return {
            "id": self._id,
            "paciente": self._paciente,
            "dni": self._dni,
            "telefono": self._telefono,
            "fecha": self._fecha,
            "hora": self._hora,
            "motivo": self._motivo,
            "estado": self._estado,
        }