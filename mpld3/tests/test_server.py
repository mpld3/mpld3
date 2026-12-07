"""Test the simple HTTP server helpers"""
import socket
import threading
import urllib.request
from http import server

import pytest

from .._server import find_open_port, generate_handler


def _occupy(port):
    sock = socket.socket()
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    sock.bind(("127.0.0.1", port))
    sock.listen(1)
    return sock


def test_find_open_port_skips_occupied():
    # Occupy the first two ports in the range; the third is free and
    # must be found (previously triangular offsets skipped it and the
    # fallback raised TypeError).
    base = find_open_port("127.0.0.1", 18931, n=50)
    socks = [_occupy(base), _occupy(base + 1)]
    try:
        assert find_open_port("127.0.0.1", base, n=3) == base + 2
    finally:
        for sock in socks:
            sock.close()


def test_find_open_port_rejects_nonpositive_n():
    with pytest.raises(ValueError):
        find_open_port("127.0.0.1", 18931, n=0)


def test_handler_query_string_and_bytes():
    handler = generate_handler(
        "<p>hi</p>",
        files={"/data.bin": ("application/octet-stream", b"\x00\x01")})
    srv = server.HTTPServer(("127.0.0.1", 0), handler)
    port = srv.server_address[1]
    try:
        for path, expected in [("/?x=1", b"hi"),
                               ("/data.bin?v=2", b"\x00\x01")]:
            thread = threading.Thread(target=srv.handle_request,
                                      daemon=True)
            thread.start()
            body = urllib.request.urlopen(
                "http://127.0.0.1:{0}{1}".format(port, path),
                timeout=5).read()
            assert expected in body
            thread.join(timeout=5)
    finally:
        srv.server_close()
