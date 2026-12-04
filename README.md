# Teardowns

Interactive 3D machines you can spin, slow down and take apart while they run.

- **Four-stroke engine** (`index.html`): a 298 cc single-cylinder engine.
- **Automatic watch** (`watch.html`): a 40 mm steel automatic with a 21-jewel movement, modelled after a Longines Master Collection (L2.793.4.78.3, calibre L888). This is an independent explainer, not affiliated with Longines.

It is a fully static site: plain HTML, JS and fonts with no build step, no server code and no outside requests. It runs on the **Cloudflare free plan** (Pages or Workers static assets), or on any static host.

## Four-stroke engine

- Every moving part is modelled: crankshaft, connecting rod, piston and rings, intake and exhaust valves with springs, twin camshafts with lobes shaped from the valve timing, spark plug, timing belt and flywheel.
- **Take apart**: an exploded view that keeps running, with a label on every part.
- **Click a part** to isolate it. The rest turns to glass, and a panel shows what that part is doing right now.
- **Live readouts**: crank and cycle angle, piston position and speed, cylinder volume, pressure, valve lift and indicated power, plus a live pressure-volume diagram.
- The charge is colour-coded through intake, compression, combustion and exhaust. Slow motion goes down to 1/40, you can step ±5°, and there's an optional firing sound.
- A guided tour starts after 15 seconds idle and hands control back on the first touch.

Pressures come from an idealized combustion model, not test-bench data.

## Automatic watch

- Case, sapphire crystal, blued hands, barleycorn dial, date wheel, main plate, mainspring barrel, gear train, escapement (escape wheel and pallet fork), balance and hairspring, bridges with jewels, rotor, sapphire caseback, and the strap with its clasp.
- The hands show your **local time**, and the date wheel shows **today's date**. The balance beats at 3.5 Hz, and the seconds hand steps 7 times a second.
- **Live readouts**: the escapement cycle (swing, unlock, impulse, lock), balance angle, beat count, mainspring wind, power reserve (up to 72 h), rotor speed, crown position and the next date change, plus a live balance-swing trace.
- **Wind it** flicks the rotor, and every rotor turn winds the mainspring. **Pull the crown** switches between winding, quick-setting the date, and setting the time. In time-setting the seconds stop.
- The same take-apart view, glass isolation, guided tour and labels as the engine, with slow motion to 1/100 and an optional tick.

The movement layout is simplified for clarity. The specs come from the manufacturer's published data.

## Controls

| Input | Action |
| --- | --- |
| Drag / pinch / scroll | Orbit and zoom |
| Click a part | Isolate it (click again or Esc to clear) |
| Space | Pause / play |
| E | Take apart / put back |
| ← → | Engine: step 5°. Watch: step a beat, a day or a minute, depending on the crown |
| C / W | Watch: pull the crown / wind it |

## Run it

No build step. The site lives in `public/`. Open `public/index.html` in a browser, or serve it:

```
python3 -m http.server 8000 -d public
```

## Host on Cloudflare (free plan)

The site is about 15 files and 880 KB, with no file over 1 MB. That's far below the free-plan limits on file count and file size. `public/_headers` sets the cache and security headers, and Cloudflare applies it on both Pages and Workers.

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

- `public/index.html` – the engine page
- `public/watch.html` – the watch page
- `public/_headers` – Cloudflare cache and security headers
- `public/assets/teardown.js` – the engine simulator (geometry, kinematics, combustion model, UI, tour)
- `public/assets/watch.js` – the watch simulator (geometry, movement timing, winding, UI, tour)
- `public/assets/three.min.js` – three.js r160 (MIT licence, © three.js authors)
- `public/assets/fonts/` – Barlow and Barlow Condensed, self-hosted (SIL Open Font License)
- `wrangler.jsonc` – Cloudflare Workers config
- `deploy/deploy.sh` – optional S3 + CloudFront upload

Inspired by [elvarofficial/teardown](https://github.com/elvarofficial/teardown).
