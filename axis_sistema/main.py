import threading
import time
import webbrowser

from controllers.servidor import iniciar_servidor
from data.base_datos import inicializar_base_datos, registrar_log

HOST = "127.0.0.1"
PUERTO = 5050


def abrir_navegador():
    time.sleep(0.8)
    webbrowser.open(f"http://{HOST}:{PUERTO}")


def ejecutar():
    inicializar_base_datos()
    servidor = iniciar_servidor(HOST, PUERTO)
    registrar_log("INICIO_SISTEMA", f"Servidor local en http://{HOST}:{PUERTO}")
    print("=" * 60)
    print("  CENTRO QUIROPRACTICO AXIS - SISTEMA CLINICO LOCAL")
    print("=" * 60)
    print(f"  Aplicacion activa en: http://{HOST}:{PUERTO}")
    print("  Presione Ctrl + C para cerrar el servidor de forma segura.")
    print("-" * 60)
    threading.Thread(target=abrir_navegador, daemon=True).start()
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        registrar_log("CIERRE_SISTEMA", "Servidor detenido por el usuario")
        print("\n[AVISO] Servidor Axis cerrado de forma segura.")
    finally:
        servidor.server_close()


if __name__ == "__main__":
    ejecutar()