# Just a Phase

Tonight’s moon — the real illuminated shape — plus moonrise, moonset, and the phases still to come. A [FunApps.net](https://funapps.net) app, in the same family as [SkyAbove](https://github.com/asujeff48/SkyLight).

## What it shows

- The moon for the moment you’re viewing, with the sunlit fraction drawn from the phase angle
- Phase name, illumination, moon age, distance, apparent size, and zodiac sign
- Next new moon and next full moon, with traditional full-moon names (Wolf Moon, Cold Moon, …)
- Supermoon, Blue Moon, Harvest Moon, and Hunter’s Moon flags
- Moonrise and moonset for a place, in that place’s time zone. Defaults to Palm Harbor, FL
- A month you can tap through, and a list of upcoming new, quarter, and full moons

Astronomy is computed in the browser with [astronomy-engine](https://github.com/cosinekitty/astronomy). No API key.

City search uses the Open-Meteo geocoding API. “Near me” uses browser geolocation, then Photon or BigDataCloud for the place name. Those calls are optional — the moon still works offline for the default place.

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173).

```bash
npm run build
npm run preview
npm run verify   # phase times against USNO, rise/set against timeanddate
```

## Railway

Deploy the same way as SkyAbove. Railway should build the `Dockerfile` from GitHub `main`.

| Setting | Value |
| --- | --- |
| Source | This repository, branch `main` |
| Builder | Dockerfile (detected automatically) |
| Start command | Leave empty. The image runs `caddy run --config Caddyfile --adapter caddyfile` |
| Port | Caddy listens on `$PORT`, which Railway sets. Local default is 3000 |
| Environment variables | None |
| Health check | Not required. `/` serves the app |

No API keys and no service variables.

`npm start` is only a non-Docker fallback: after `npm run build`, it serves `dist/` on `$PORT` with Node. Production should use the Dockerfile, not that script.

## How the flags are defined

- **Supermoon** — a full moon whose center is closer than 360,000 km (the cutoff timeanddate uses).
- **Blue Moon** — the second full moon in the same calendar month, in the place’s time zone.
- **Harvest Moon** — the full moon closest to the September equinox. **Hunter’s Moon** is the full moon after it.
- Monthly names (Wolf, Snow, Worm, …) follow the traditional list, by the full moon’s local month.
