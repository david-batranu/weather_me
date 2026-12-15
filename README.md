# Weather Me

A device-installable **2.5D Isometric Weather PWA** built with React, TypeScript, Vite, Tailwind CSS, and Cloudflare Workers & Pages (Free Plan).

## Features
- **2.5D Isometric Micro-Location Diorama:** Renders a 50 m OpenStreetMap neighborhood around your exact GPS location—or automatically switches to the city's representative landmark with adaptive radius when accuracy is coarse or a city center is selected—with animated weather effects.
- **Multi-Source Weather Aggregation:** Combines **ECMWF IFS**, **DWD ICON-EU**, **Météo-France ARPEGE**, **NOAA GFS**, **MET Norway (`yr.no`)**, and **US NWS** (in the US), surfacing consensus forecasts and model spread.
- **Air Quality, O₃ & Allergies:** Hourly and current EU/US AQI, Ozone (O₃), PM2.5, PM10, NO₂, and regional pollen (Ambrosia/Ragweed, Grass, Birch, Alder, Mugwort, Olive) with progressive disclosure.
- **10-Day Multi-Location Comparison:** Compare 2–4 cities side by side with an overlaid 10-day SVG chart (Temp, Rain, Wind, UV, AQI) and day-by-day matrix.
- **Battery-Friendly & Dual-Theme:** 30 fps canvas cap, `IntersectionObserver` + `visibilitychange` pausing, **Eco Mode** (static frame), one-shot coarse geolocation, and Light/Dark themes.

## Commands
```bash
npm install
npm run dev        # Local Vite dev server with /api/overpass proxy
npm run typecheck  # Typecheck app & Cloudflare Worker
npm run build      # Build production PWA bundle into dist/
npm run deploy     # Build and deploy to Cloudflare Workers & Pages
```
