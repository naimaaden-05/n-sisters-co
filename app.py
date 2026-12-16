from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import argparse


class Storefront(SimpleHTTPRequestHandler):

    def do_GET(self):
        path = urlsplit(self.path).path

        if path not in ("/", "/index.html") and not path.startswith("/static/"):
            self.send_error(404)
            return

        super().do_GET()

    def translate_path(self, path):
        target = Path(super().translate_path(path)).resolve()
        root = Path(self.directory).resolve()

        allowed = (
            target in (root, root / "index.html")
            or (root / "static") in target.parents
        )

        return str(target if allowed else root / "__not_found__")

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=5017)
    parser.add_argument("--host", default="127.0.0.1")
    args = parser.parse_args()

    print(f"N Sisters & Co: http://{args.host}:{args.port}")

    server = ThreadingHTTPServer(
        (args.host, args.port),
        partial(
            Storefront,
            directory=str(Path(__file__).parent)
        )
    )

    server.serve_forever()
