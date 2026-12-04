"""Local stand-in for Cloudflare static hosting, for QA.  Usage: python3 tests/qa_server.py public [PORT]
Applies public/_headers (path patterns with *), serves extensionless .html (pretty URLs),
and returns 404.html with status 404 for unknown paths."""
import http.server, os, sys, fnmatch

ROOT = os.path.abspath(sys.argv[1])
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8770

def load_rules():
    rules, cur = [], None
    for line in open(os.path.join(ROOT, '_headers')):
        if not line.strip() or line.lstrip().startswith('#'):
            continue
        if not line[0].isspace():
            cur = (line.strip(), []); rules.append(cur)
        else:
            k, v = line.strip().split(':', 1); cur[1].append((k.strip(), v.strip()))
    return rules
RULES = load_rules()

class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def log_message(self, *a): pass
    def end_headers(self):
        path = self.path.split('?')[0]
        merged = {}
        for pat, hs in RULES:
            if fnmatch.fnmatch(path, pat):
                for k, v in hs: merged[k] = (merged[k] + ', ' + v) if k in merged else v
        for k, v in merged.items(): self.send_header(k, v)
        super().end_headers()
    def do_GET(self):
        path = self.path.split('?')[0]
        fs = os.path.join(ROOT, path.lstrip('/'))
        if path != '/' and not os.path.exists(fs) and os.path.exists(fs + '.html'):
            self.path = path + '.html'
        elif path != '/' and not os.path.exists(fs):
            body = open(os.path.join(ROOT, '404.html'), 'rb').read()
            self.send_response(404); self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body); return
        super().do_GET()

H.extensions_map.update({'.js': 'text/javascript', '.mjs': 'text/javascript', '.woff2': 'font/woff2'})
http.server.ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
