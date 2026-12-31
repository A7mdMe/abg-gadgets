# Codex Meter 3.0

A compact, unofficial desktop meter displaying remaining 5-hour and weekly Codex usage limits, reset countdowns, connection status and the next refresh. Refreshes every 10 seconds, with retry backoff and timeout recovery. Width: 130 px; three heights (160/174/188 px).

## Install and configure

1. Install the Windows Desktop Gadgets host (e.g. 8GadgetPack).
2. Install Codex on **Windows**, sign in with your own ChatGPT account, and ensure the local Codex authentication file exists. The gadget looks at `%CODEX_HOME%\auth.json`, falling back to `%USERPROFILE%\.codex\auth.json`. If Codex is only signed in within WSL or uses a different credential store, the gadget may show Login needed; use the supported local login arrangement, not a copied token from another person.
3. Open `Codex-Meter-3.0.gadget`, then add it to the sidebar.
4. Open the gear menu. Set the display name (default **CODEX**; e.g. IBN CODEX), theme and height. Save. Empty names revert to CODEX. Long labels are ellipsized; hover to see the full name. The gadget catalog name stays Codex Meter.

## Data and privacy

This gadget reads the active local Codex ChatGPT login's access token from auth.json and sends it as a bearer credential only to the OpenAI-hosted usage endpoint, `https://chatgpt.com/backend-api/wham/usage`. It does not implement token refresh or send credentials to an ABG service. The endpoint is an internal, undocumented service and can change or stop working; this is not an official API integration. Do not share auth.json or paste access tokens into the gadget, issues or repository. No credentials are shipped in this package.

If login expires, authenticate normally through Codex. On 401/403, check login; on 429, allow the backoff. The quotas reflect the response returned by the endpoint, not an independently measured account balance.

## Settings and themes

Display name, 15 original themes, Random rotation every 10 minutes, sizes, manual refresh and status timer. Settings use the gadget host's local settings, with a file fallback at `%LOCALAPPDATA%\CodexMeter.preferences.txt`. Native settings are optional; the in-gadget gear also works. This file contains display preferences, not credentials.

Source is in `src/`. The installer is a ZIP-format gadget archive.
