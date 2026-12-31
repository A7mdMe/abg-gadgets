#!/usr/bin/env python3
"""Read-only host resource metrics. Bind to loopback; use existing HTTPS proxy."""
import hmac
import json
import os
import re
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

TOKEN = os.environ.get("ABG_METRICS_TOKEN", "")
if not re.fullmatch(r"[0-9a-f]{64}", TOKEN):
    raise SystemExit("ABG_METRICS_TOKEN must be 64 lowercase hex characters")
PORT = int(os.environ.get("ABG_METRICS_PORT", "18731"))
LOCK = threading.Lock()
SAMPLE = None

def cpu():
    with open("/proc/stat", encoding="ascii") as f:
        row = list(map(int, f.readline().split()[1:9]))
    return sum(row), row[3] + row[4]

def measure(prev, current):
    delta = current[0] - prev[0]
    utilization = 100 * (delta - (current[1] - prev[1])) / delta if delta > 0 else 0
    with open("/proc/meminfo", encoding="ascii") as f:
        mem = {line.split(":")[0]: int(line.split()[1])
               for line in f if line.startswith(("MemTotal:", "MemAvailable:"))}
    disk = os.statvfs("/")
    return {"cpu": round(max(0, min(100, utilization)), 1),
            "ram_used_kib": max(0, mem["MemTotal"] - mem["MemAvailable"]),
            "ram_total_kib": mem["MemTotal"],
            "disk_used_kib": (disk.f_blocks - disk.f_bfree) * disk.f_frsize // 1024,
            "disk_total_kib": disk.f_blocks * disk.f_frsize // 1024}

def collect():
    global SAMPLE
    previous = cpu()
    while True:
        time.sleep(2)
        try:
            current = cpu()
            value = measure(previous, current)
            previous = current
            with LOCK:
                SAMPLE = (time.monotonic(), value)
        except (OSError, ValueError, KeyError, IndexError):
            with LOCK:
                SAMPLE = None

class Handler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        # Never emit incoming headers or credentials.
        pass

    def reply(self, code, payload):
        body = json.dumps(payload, separators=(",", ":")).encode("ascii")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path != "/metrics":
            return self.reply(404, {"error": "not_found"})
        provided = self.headers.get("Authorization", "")
        if not hmac.compare_digest(provided.encode("utf-8"), ("Bearer " + TOKEN).encode("ascii")):
            return self.reply(401, {"error": "unauthorized"})
        with LOCK:
            snapshot = SAMPLE
        if snapshot is None or time.monotonic() - snapshot[0] > 8:
            return self.reply(503, {"error": "metrics_unavailable"})
        return self.reply(200, snapshot[1])

    def do_POST(self):
        return self.reply(405, {"error": "method_not_allowed"})

if __name__ == "__main__":
    threading.Thread(target=collect, daemon=True).start()
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
