"""Serve just the static website, with module and WebAssembly MIME types."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
import webbrowser


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      '.mjs': 'text/javascript', '.wasm': 'application/wasm'}


directory = str(Path(__file__).resolve().parents[1] / 'docs')
for port in range(4174, 4195):
    try:
        server = ThreadingHTTPServer(('127.0.0.1', port), partial(Handler, directory=directory))
        break
    except OSError:
        continue
else:
    raise SystemExit('No available local port.')
url = f'http://127.0.0.1:{port}/'
print('MotionCue:', url, flush=True)
if '--open' in sys.argv:
    webbrowser.open(url)
try:
    server.serve_forever()
except KeyboardInterrupt:
    server.server_close()

