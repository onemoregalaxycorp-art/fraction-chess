# Быстрый локальный сервер игры для разработки (вместо `python -m http.server`, который отдаёт большие модели медленно
# и без кэша). Многопоточный, большие блоки при отдаче, правильные типы (.glb, .webp, .mjs), кэш браузера с перепроверкой:
# браузер хранит файлы и каждый раз спрашивает «не изменилось ли?» (ответ 304 — мгновенно): правки видны сразу.
# Запуск: python tools/fast_server.py [порт]   (по умолчанию 8770), корень — папка игры.
import os, sys, shutil, socket
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8770
HEAVY = ('.glb', '.gltf', '.webp', '.png', '.jpg', '.jpeg', '.mp3', '.webm', '.ogg', '.wav', '.bin', '.ktx2')


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
                      '.webp': 'image/webp', '.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm'}

    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def end_headers(self):
        p = self.path.split('?')[0].lower()
        # всё — с перепроверкой: неизменённый файл браузер берёт из кэша по ответу 304 (мгновенно), изменённый — скачивает заново
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def copyfile(self, src, dst):
        shutil.copyfileobj(src, dst, 1 << 20)          # блоки по 1 МБ вместо 64 КБ

    # отладка: POST /__shot/<имя> с data:image/jpeg;base64,... → art/_shots/<имя>.jpg (снимки кадра из FC.GL._dev.snap)
    def do_POST(self):
        import base64, re
        m = re.fullmatch(r'/__shot/([\w-]{1,60})', self.path)
        if not m: self.send_error(404); return
        data = self.rfile.read(int(self.headers.get('Content-Length', 0))).decode('ascii', 'ignore')
        out = os.path.join(ROOT, 'art', '_shots'); os.makedirs(out, exist_ok=True)
        with open(os.path.join(out, m.group(1) + '.jpg'), 'wb') as f: f.write(base64.b64decode(data.split(',', 1)[-1]))
        self.send_response(204); self.end_headers()

    def log_message(self, *a):
        pass                                            # без строки в консоли на каждый файл


class Server(ThreadingHTTPServer):
    daemon_threads = True

    def server_bind(self):
        self.socket.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        super().server_bind()


if __name__ == '__main__':
    print(f'Fraction Chess: http://localhost:{PORT}/index-gl.html  (папка {ROOT})', flush=True)
    Server(('', PORT), Handler).serve_forever()
