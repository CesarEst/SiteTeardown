# Four-Stroke Teardown

An interactive 3D four-stroke engine you can spin, slow down and take apart while it runs.

A fully static site: plain HTML, JS and fonts with no build step, no server code and no outside requests. It runs on the **Cloudflare free plan** (Pages or Workers static assets), or on any static host.

## What's in it

- A 298 cc single-cylinder engine (77 mm bore, 64 mm stroke, 110 mm rod, 10.5:1) with every moving part modelled: crankshaft, connecting rod, piston and rings, intake and exhaust valves with springs, twin camshafts with lobes shaped from the valve timing, spark plug, timing belt and flywheel.
- **Take apart** – an exploded view that keeps running, with a label on every part.
- **Click a part** to isolate it; the rest turns to glass and a panel shows what that part is doing right now.
- **Live readouts** – crank and cycle angle, piston position and speed, cylinder volume, pressure, valve lift, indicated power, plus a live pressure-volume diagram.
- Colour-coded charge (intake, compression, combustion, exhaust), slow motion down to 1/40, step ±5°, optional firing sound.
- A guided tour that starts after 15 seconds idle and hands control back on the first touch.

Pressures come from an idealized combustion model, not test-bench data.

## Controls

| Input | Action |
| --- | --- |
| Drag / pinch / scroll | Orbit and zoom |
| Click a part | Isolate it (click again or Esc to clear) |
| Space | Pause / play |
| E | Take apart / put back |
| ← → | Step 5° |

## Run it

No build step. The site lives in `public/`. Open `public/index.html` in a browser, or serve it:

```
python3 -m http.server 8000 -d public
```

## Host on Cloudflare (free plan)

The site is about a dozen files and 840 KB, with no file over 1 MB. That's far below the free-plan limits on file count and file size. `public/_headers` sets the cache and security headers, and Cloudflare applies it on both Pages and Workers.

### Option A: Cloudflare Pages, deploys on every push (simplest)

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → pick `CesarEst/SiteTeardown`.
2. Build settings:
   - Framework preset: **None**
   - Build command: *(leave empty)*
   - Build output directory: **`public`**
3. **Save and Deploy.** The site goes live at `https://<project>.pages.dev`, and every push to `main` redeploys it.
4. Optional: **Custom domains** → add your domain. If its DNS is already on Cloudflare, the record and certificate are set up for you.

Without Git, you can also upload from your machine: `npx wrangler pages deploy public --project-name siteteardown`

### Option B: Cloudflare Workers static assets

`wrangler.jsonc` is already set up (static files only, no Worker script):

```
npx wrangler login
npx wrangler deploy
```

The site is served at `https://siteteardown.<your-subdomain>.workers.dev`. Static asset requests are served without running a Worker. To deploy on every push, connect the repo under **Workers & Pages → Create → Import a repository** and leave the deploy command as `npx wrangler deploy`.

### What `_headers` sets

- `index.html`: `no-cache`, so a new deploy shows up right away
- `/assets/*`: cached for one day
- On every response: a strict Content-Security-Policy (everything from the site itself, nothing from other origins), `nosniff`, `SAMEORIGIN` framing, a Referrer-Policy, and a Permissions-Policy that turns off the camera, microphone and location

### Other hosts

`deploy/deploy.sh` uploads `public/` to S3 and refreshes CloudFront: `BUCKET=… DISTRIBUTION_ID=… ./deploy/deploy.sh`. On S3 + CloudFront, `_headers` has no effect; the script sets the cache headers itself.

## Files

- `public/index.html` – page, layout and styles
- `public/_headers` – Cloudflare cache and security headers
- `public/assets/teardown.js` – the simulator (geometry, kinematics, combustion model, UI, tour)
- `public/assets/three.min.js` – three.js r160 (MIT licence, © three.js authors)
- `public/assets/fonts/` – Barlow and Barlow Condensed, self-hosted (SIL Open Font License)
- `wrangler.jsonc` – Cloudflare Workers config
- `deploy/deploy.sh` – optional S3 + CloudFront upload

Inspired by [elvarofficial/teardown](https://github.com/elvarofficial/teardown).
