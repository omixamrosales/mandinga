# Servidor local sin caché: así el navegador siempre carga la última versión de los archivos.
# Uso: python serve.py   (y abrir http://localhost:8123)
import http.server
import os
import socketserver

PORT = int(os.environ.get("PORT", 8123))

# Con varios hilos: si el navegador deja una conexión abierta sin usar (Chrome lo hace para adelantarse),
# las demás no se quedan esperando. Con un solo hilo a veces no cargaban los scripts y la página quedaba muerta.
class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


with Server(("", PORT), NoCacheHandler) as httpd:
    print(f"Mandinga en http://localhost:{PORT}")
    httpd.serve_forever()
