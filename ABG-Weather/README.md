# ABG Weather 1.1

Compact 130 × 145 px weather widget: current conditions, temperature, today's/tomorrow's high and low, US AQI, freshness, manual refresh, 15 themes and Random every 10 minutes.

## Install and configure
1. Open `ABG-Weather-1.1.gadget` in 8GadgetPack.
2. Use the gear to select Celsius/Fahrenheit and theme. Next opens location settings; choose a preset city or enter the name and latitude/longitude for a custom city. The generic default preset is Riyadh.
3. Weather works without an API key using Open-Meteo. To enable air quality, create your own free Community API key in [IQAir Dashboard](https://dashboard.iqair.com/) under Air Quality API.
4. Go to the third settings page and enter the IQAir key; Save. The AQI shows Set key until configured. If it shows Check key, verify your subscription and Key status.

## Data and privacy
- Open-Meteo supplies current and daily forecast temperatures, updated every 5 minutes.
- IQAir supplies US AQI for the nearest supported city, requested every 10 minutes; manual AQI requests are throttled. The source's measurement timestamp is checked and old readings are marked Stale. City-level AQI is not a sensor in your room or necessarily your exact street.
- No fallback to Open-Meteo's modeled air-quality value.
- Location is sent to the weather and AQI providers; the IQAir key is sent only to IQAir over HTTPS. The key is stored locally in plaintext in `%LOCALAPPDATA%\ABGWeather.prefs.json`. Do not commit or share that file. No API credentials are embedded.

Sources: [Open-Meteo forecast documentation](https://open-meteo.com/en/docs), [IQAir API documentation](https://api-docs.iqair.com/). Third-party usage limits and terms apply. Source code is in `src/`.
