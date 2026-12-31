# Linux metrics service (generic deployment)

The service exposes CPU, available memory-derived usage and root disk usage only. It binds to 127.0.0.1, requires a random bearer token for every request, and runs as a restricted systemd service. All paths below are generic service paths; no personal deployment information is included.

## Prerequisites

Python 3, systemd, sudo access to your own Linux server, and a valid HTTPS reverse proxy (Caddy or Nginx). Choose a free loopback port (default 18731). Do not expose that port publicly.

## Install

From this directory on the server:

```bash
sudo ss -ltnp | grep ':18731 ' || true
```

If occupied, select a different port and adjust both the configuration below and the proxy template before installing.

```bash
sudo install -d -m 0755 /opt/abg-oracle-monitor
sudo install -m 0644 metrics.py /opt/abg-oracle-monitor/metrics.py
sudo install -m 0644 abg-oracle-monitor.service /etc/systemd/system/abg-oracle-monitor.service
sudo python3 - <<'PY'
import os, secrets
path = '/etc/abg-oracle-monitor.env'
fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
with os.fdopen(fd, 'w') as f:
    f.write('ABG_METRICS_TOKEN=' + secrets.token_hex(32) + '\nABG_METRICS_PORT=18731\n')
PY
sudo systemctl daemon-reload
sudo systemctl enable --now abg-oracle-monitor
sudo systemctl status abg-oracle-monitor --no-pager
```

The command creates a random unique token. If the environment file exists, creation fails deliberately; do not overwrite or regenerate an existing live deployment without planning rotation.

## HTTPS reverse proxy

Use your own hostname with correct DNS and TLS certificate. The supplied `Caddyfile.example` is a **template**, not an active config; replace the example hostname and merge it into your own Caddy configuration only after reviewing conflicts. Validate the entire config before reload. The Nginx template instead belongs inside an existing HTTPS virtual host; use its exact public path. Never expose port 18731 directly. If your proxy runs in a container, it must have intentional access to the backend; its localhost is not the host localhost.

For a native Caddy installation, validate before reload:

```bash
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo systemctl reload caddy
```

For Nginx, validate with `sudo nginx -t` before reloading.

## Verify and configure the gadget

Access `https://monitor.example.com/metrics` (replace the example hostname with your actual hostname). Without credentials, expect HTTP 401; with a valid read-only bearer token, expect 200 JSON containing CPU, RAM and disk counters. The exact Nginx example path is `/abg-oracle/metrics`. Retrieve your token privately from the root-protected environment file and enter it directly into the gadget settings; do not put it in the URL or share it in chat, screenshots, logs, Git or issue reports. If exposed, rotate the token and restart the service. Keep TLS verification enabled.

## Uninstall

Remove only the added reverse-proxy location, validate and reload the proxy, then:

```bash
sudo systemctl disable --now abg-oracle-monitor
sudo rm /etc/systemd/system/abg-oracle-monitor.service
sudo systemctl daemon-reload
```

After confirming no other instance needs the files, you may remove the dedicated `/opt/abg-oracle-monitor` directory and `/etc/abg-oracle-monitor.env`. Do not touch other services.
