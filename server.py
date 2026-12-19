"""Servidor local de desarrollo con los encabezados necesarios para LibRaw."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class IsolatedHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Cross-Origin-Embedder-Policy", "require-corp")
        super().end_headers()


if __name__ == "__main__":
    handler = partial(IsolatedHandler, directory="dist")
    ThreadingHTTPServer(("127.0.0.1", 8000), handler).serve_forever()
