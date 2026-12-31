# ABG Oracle Monitor 2.0

A read-only Linux server CPU, RAM and root-filesystem monitor via an authenticated HTTPS endpoint. Works with Oracle Cloud or another Linux host. Width: 130 px; height: 123 px. Polls every 10 seconds and displays freshness/status. Includes 15 original themes and Random rotation.

## Install and configure
1. Follow [server setup](server/README.md) on your own Linux host (Python 3, systemd and an HTTPS reverse proxy).
2. Install `ABG-Oracle-Monitor-2.0.gadget` using 8GadgetPack.
3. Open the gear, enter your own HTTPS metrics endpoint and generated 64-character lowercase hex read-only token, select a theme and save.
4. If it shows offline, verify the URL, certificate, token, service status and reverse proxy.

No server address, token, SSH configuration, hostname IP, private key or personal configuration is bundled. The default URL/token are empty. The gadget reads metrics only, never starts SSH or PowerShell, and does not need access to the server's SSH credentials.

Runtime credentials are saved locally in `%LOCALAPPDATA%\ABGOracleMonitor.https.json` **in plaintext**; protect that file and never commit or upload it. The bearer token is sent only to the configured HTTPS endpoint; certificate validation remains enabled and redirects are blocked. If the token is disclosed, rotate it on the server.

Source: `src/`. Server files and generic proxy examples: `server/`.
