from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import os, webbrowser, threading
os.chdir(Path(__file__).resolve().parent)
server = ThreadingHTTPServer(('127.0.0.1',8000),SimpleHTTPRequestHandler)
print('Wasla: http://localhost:8000 — keep this window open. Ctrl+C to stop.')
threading.Timer(0.5,lambda:webbrowser.open('http://localhost:8000')).start()
try: server.serve_forever()
except KeyboardInterrupt: pass
finally: server.server_close()
