#!/usr/bin/env python3
"""Локальный сервер игры без кэширования файлов превью."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class GameHandler(SimpleHTTPRequestHandler):
    def send_head(self):
        # Даже старый закэшированный ответ не должен дать 304 со старым файлом.
        for header in ("If-Modified-Since", "If-None-Match"):
            if header in self.headers:
                del self.headers[header]
        return super().send_head()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()


if __name__ == "__main__":
    handler = partial(GameHandler, directory=ROOT)
    server = ThreadingHTTPServer(("0.0.0.0", 8000), handler)
    print("Игра доступна на http://0.0.0.0:8000 (кеширование отключено)", flush=True)
    server.serve_forever()
