#!/usr/bin/env python3
"""静态页面 + 同源抓取代理：浏览器只请求本服务器，由服务器抓取目标网页。"""
import ipaddress
import os
import socket
import ssl
import urllib.error
import urllib.parse
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PORT = int(os.environ.get("PORT", "8000"))
ROOT = os.path.dirname(os.path.abspath(__file__))
MAX_BYTES = 2_000_000
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 ArenaDemo/1.0"


def check_target(target):
    parsed = urllib.parse.urlparse(target)
    if parsed.scheme not in ("http", "https"):
        return False, "仅支持 http/https"
    host = parsed.hostname
    if not host:
        return False, "缺少主机名"
    port = parsed.port or (443 if parsed.scheme == "https" else 80)
    try:
        infos = socket.getaddrinfo(host, port, socket.AF_UNSPEC, socket.SOCK_STREAM)
    except Exception as exc:
        return False, f"DNS 解析失败：{exc}"
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if ip.is_loopback:
            continue  # 本地演示放通，便于自测
        if ip.is_private or ip.is_link_local or ip.is_reserved or ip.is_multicast:
            return False, "目标 IP 不属于公网地址"
    return True, ""


class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        ok, why = check_target(newurl)
        if not ok:
            raise urllib.error.HTTPError(newurl, code, "跳转被拦截：" + why, headers, fp)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


try:
    import certifi
    SSL_CONTEXT = ssl.create_default_context(cafile=certifi.where())
except Exception:
    SSL_CONTEXT = ssl.create_default_context()

OPENER = urllib.request.build_opener(
    SafeRedirect(), urllib.request.HTTPSHandler(context=SSL_CONTEXT)
)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/fetch":
            target = urllib.parse.parse_qs(parsed.query).get("url", [""])[0]
            self.handle_fetch(target)
            return
        super().do_GET()

    def handle_fetch(self, target):
        if not target:
            self.respond(400, "缺少 url 参数")
            return
        ok, why = check_target(target)
        if not ok:
            self.respond(400, why)
            return
        try:
            req = urllib.request.Request(
                target,
                headers={"User-Agent": UA, "Accept": "text/html,application/xhtml+xml,*/*;q=0.8"},
            )
            with OPENER.open(req, timeout=15) as response:
                data = response.read(MAX_BYTES)
        except urllib.error.HTTPError as exc:
            self.respond(502, f"目标返回 HTTP {exc.code}")
            return
        except Exception as exc:
            self.respond(502, f"抓取失败：{exc}")
            return
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def respond(self, code, message):
        body = message.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):
        if "/api/fetch" in (self.path or ""):
            super().log_message(fmt, *args)


if __name__ == "__main__":
    server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    print(f"Arena server running at http://localhost:{PORT}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
