import http.server
import json
import mimetypes
import os
import shutil
import socketserver
import sys
import threading
import urllib.parse
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MUSIC_DIR = (ROOT.parent / "MUSIC FOR VISUAL").resolve()
AUDIO_EXTS = {".wav", ".mp3", ".ogg", ".flac"}

# Explicit MIME types so ES modules and GLB models always load cleanly on Windows
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("model/gltf-binary", ".glb")
mimetypes.add_type("model/gltf+json", ".gltf")
mimetypes.add_type("audio/wav", ".wav")
mimetypes.add_type("audio/mpeg", ".mp3")


class EngineHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        # Prevent stale caching while iterating on shaders and scenes
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlsplit(self.path)

        if parsed.path == "/api/tracks":
            tracks = []
            if MUSIC_DIR.is_dir():
                tracks = sorted(
                    p.name
                    for p in MUSIC_DIR.iterdir()
                    if p.is_file() and p.suffix.lower() in AUDIO_EXTS
                )
            payload = json.dumps(tracks, ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
            return

        if parsed.path.startswith("/music/"):
            raw_name = parsed.path[len("/music/"):]
            filename = Path(urllib.parse.unquote(raw_name)).name
            target = (MUSIC_DIR / filename).resolve()
            if (
                not filename
                or target.parent != MUSIC_DIR
                or not target.is_file()
                or target.suffix.lower() not in AUDIO_EXTS
            ):
                self.send_error(404, "Audio file not found")
                return

            ctype, _ = mimetypes.guess_type(str(target))
            ctype = ctype or "application/octet-stream"
            size = target.stat().st_size
            self.send_response(200)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(size))
            self.send_header("Accept-Ranges", "none")
            self.end_headers()
            try:
                with target.open("rb") as fh:
                    shutil.copyfileobj(fh, self.wfile)
            except (BrokenPipeError, ConnectionResetError):
                pass
            return

        super().do_GET()


class ReusableTCPServer(socketserver.TCPServer):
    allow_reuse_address = True


def start_server(port: int = 8080, open_browser: bool = True):
    os.chdir(ROOT)
    server = None
    chosen_port = port

    for candidate in range(port, port + 10):
        try:
            server = ReusableTCPServer(("127.0.0.1", candidate), EngineHandler)
            chosen_port = candidate
            break
        except OSError:
            continue

    if server is None:
        raise RuntimeError(f"Nelze spustit server na portech {port}-{port + 9}")

    url = f"http://127.0.0.1:{chosen_port}/"
    print(f"TRXSH PS1 Engine běží na {url}")
    print("Ukončíš ho stiskem Ctrl+C.")

    if open_browser:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer ukončen.")
    finally:
        server.server_close()


if __name__ == "__main__":
    no_browser = "--no-browser" in sys.argv
    requested_port = 8080
    for arg in sys.argv[1:]:
        if arg.isdigit():
            requested_port = int(arg)
    start_server(port=requested_port, open_browser=not no_browser)
