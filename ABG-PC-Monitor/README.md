# ABG PC Monitor 1.0

Read-only resource monitor for the local Windows PC: total CPU, busiest GPU engine utilization, physical RAM used/total and selected local disk used/total. Width: 130 px; height: 145 px.

## Install

Open `ABG-PC-Monitor-1.0.gadget` with 8GadgetPack and add it to the sidebar. Use the gear to select the disk and theme. No server, API key or companion application is needed.

## How it works
CPU uses the sidebar host counter or WMI; GPU uses Windows GPU Engine performance counters; memory and storage use local Windows APIs. CPU is sampled every 2 seconds, GPU and RAM every 5 seconds, disk every 10 seconds. GPU represents the busiest aggregated engine, not VRAM or a GPU-temperature reading. GPU may show N/A if the Windows version, driver or counters do not expose the required data. RAM includes Windows-wide usage, not only WSL.

15 themes plus Random every 10 minutes. No external network requests or shell commands. Settings are local; source is in `src/`.
