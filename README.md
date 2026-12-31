# ABG Gadgets

A collection of independent Windows Desktop Gadgets for 8GadgetPack, with a consistent 130-pixel dashboard width and a shared set of 15 themes plus Random (new theme every ten minutes).

<img src="docs/screenshot.png" alt="The six ABG gadgets in the Windows sidebar" width="149">

Used daily by the maintainer on GadgetPack 39.0.0 with Windows 10. The Codex Meter in the screenshot is a personal build with a custom name. The published version has an editable display name, which is CODEX by default.

**Codex Meter** tracks what remains of your 5-hour and weekly Codex limits, with a live countdown to each reset.

| Gadget | Version | Extra setup |
| --- | --- | --- |
| [Codex Meter](Codex-Meter/) | 3.0 | Local Codex CLI ChatGPT login |
| [ABG PC Monitor](ABG-PC-Monitor/) | 1.0 | None; GPU requires Windows performance counters |
| [ABG Oracle Monitor](ABG-Oracle-Monitor/) | 2.0 | Linux metrics service, HTTPS and a read-only token |
| [ABG Clipboard](ABG-Clipboard/) | 2.6 | Locally compiled Windows helper |
| [ABG Clock](ABG-Clock/) | 1.0 | None |
| [ABG Weather](ABG-Weather/) | 1.1 | Optional free IQAir API key for AQI |

## Install
Install a compatible Windows Desktop Gadgets host such as 8GadgetPack, then open an individual `.gadget` installer. Follow that gadget's README. Each folder is standalone and includes its own installer and editable source in `src/`. To update, remove the previous gadget instance and install the new package; do not delete the user's saved configuration unless you intentionally want to reset it.

These are community projects, not official products of OpenAI, Oracle, 8GadgetPack, IQAir or Open-Meteo. Legacy sidebar gadgets run with significant local privileges. Review source before installing and only install trusted gadgets. The package does not include any user's login, API keys, clipboard history, server credentials, personal endpoint or running service state. Runtime settings stay on the user's machine.

## Build
Each `.gadget` is an ordinary ZIP archive whose root contains `gadget.xml`, HTML, scripts and artwork. To rebuild after editing, ZIP the **contents** of the individual `src/` directory and rename the archive to `.gadget` (do not zip the parent directory). For Clipboard, separately compile the helper as described in its README.

All 15 original themes are preserved: Obsidian, Midnight Blue, Paper, Nebula, Matrix, Royal Blue, D3VERSE Legendary, DragoVerse, ABG Prime, ABG TASI, ABG Brain, Jarid, Half Ice, ABG Downloader and Golden Hour.

## Support the project

ABG Gadgets is free. If it helps you, you can support its development with a cryptocurrency donation.

| Currency | Network | Address |
|---|---|---|
| USDT | Tron (TRC-20) | `TNTAzxMSVEVoFNccmeHEZd71WDXsTfLVwY` |
| BTC | Bitcoin | `bc1quzqg95vjlwtn6adnq8enyxu925z47f5c94wa2f` |
| ETH | Ethereum (ERC-20) | `0x18f9aD4D7A997b16B8063D5CB3e85d4d16aA68dA` |

Send each currency only on the network shown. Crypto transfers cannot be reversed, so check the full address before you send. Donations are voluntary and do not buy support, features or a different license.

## License
Released under the [MIT License](LICENSE). Third-party services remain subject to their own terms and availability.
