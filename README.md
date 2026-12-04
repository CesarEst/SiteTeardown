# Teardowns

Interactive 3D machines you can spin, slow down and take apart while they run.

- **Four-stroke engine** (`index.html`): a 298 cc single-cylinder engine.
- **Automatic watch** (`watch.html`): a 40 mm steel automatic with a 21-jewel movement, modelled after a Longines Master Collection (L2.793.4.78.3, calibre L888). This is an independent explainer, not affiliated with Longines.
- **Guitar** (`guitar.html`): a single-cut electric guitar in vintage sunburst. Its body, neck, hardware, pickups and wiring come apart. It's a simplified educational model, not affiliated with Gibson.

Two looks: **Estrada Designs** (the default studio theme, with a Technical CAD wireframe view) and **Classic**. The switch is in the menu and is remembered per browser. `theme.js` applies the look before first paint, so the page never flickers.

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

No build step. The site lives in `public/`. It uses ES modules, so serve it over HTTP (opening the file directly won't work):

```
python3 -m http.server 8000 -d public
```

## Host on Cloudflare (free plan)

The site is about 17 files and 880 KB, with no file over 1 MB, far below the free-plan limits on file count and file size. `public/_headers` sets the cache and security headers.

### Production: Cloudflare Workers Builds (Git-connected)

Cloudflare builds and deploys every push to `main` itself; no secrets live in GitHub.

1. Cloudflare dashboard → **Workers & Pages** → the `siteteardown` Worker → **Settings → Builds → Connect** → pick `CesarEst/SiteTeardown`. (If GitHub asks, give the **Cloudflare Workers and Pages** app access to this repository.)
2. Build settings:
   - Build command: *(none)*
   - Deploy command: `npx wrangler deploy`
   - Root directory: `/`
3. Save. The site is served at `https://siteteardown.<your-subdomain>.workers.dev`; add a custom domain under **Settings → Domains & Routes** if you like.

Cloudflare installs the pinned Wrangler from `package-lock.json`, then `wrangler deploy` reads `wrangler.jsonc` and uploads only `public/` (static assets, no Worker script), with `404.html` for unknown paths. The Worker name in the dashboard must match `"name"` in `wrangler.jsonc` (`siteteardown`).

### CI: GitHub Actions

`.github/workflows/ci.yml` runs on every push and pull request. It needs no secrets, and its actions are pinned to commit SHAs.

| Job | What it proves |
| --- | --- |
| Cloudflare compatibility | Required files exist, free-plan limits hold, `_headers` is within limits, and `wrangler deploy --dry-run` with the pinned Wrangler accepts the config and assets |

To check Cloudflare compatibility locally, run `npm ci && npm run check:cloudflare`. To deploy by hand, run `npx wrangler login && npm run deploy`.

### Alternative: Cloudflare Pages

**Workers & Pages → Create → Pages → Connect to Git** → `CesarEst/SiteTeardown`, with framework preset **None**, an empty build command, and build output directory **`public`**.

### What `_headers` sets

- `index.html`: `no-cache`, so a new deploy shows up right away
- `/assets/*`: cached for one day
- On every response: a strict Content-Security-Policy (everything from the site itself, nothing from other origins), `nosniff`, `SAMEORIGIN` framing, a Referrer-Policy, and a Permissions-Policy that turns off the camera, microphone and location

### Other hosts

`deploy/deploy.sh` uploads `public/` to S3 and refreshes CloudFront: `BUCKET=… DISTRIBUTION_ID=… ./deploy/deploy.sh`. On S3 + CloudFront, `_headers` has no effect; the script sets the cache headers itself.

## Files

```
public/
  index.html            four-stroke engine page
  watch.html            automatic watch page
  guitar.html           guitar page
  404.html              not-found page (served by Cloudflare for unknown paths)
  _headers              Cloudflare cache + security headers
  assets/
    css/site.css        shared styles (tokens, layout, controls, panels)
    js/core.js          shared runtime: viewer, orbit camera, parts, explode + glass isolation,
                        labels, focus panel, controls, guided tour, sound, frame loop
    js/engine.js        engine model + combustion/valve-timing simulation
    js/watch.js         watch model + movement timing, winding, crown, date
    js/guitar.js        guitar model (static parts)
    js/studio.js        Estrada Designs / Classic switch + Technical CAD view
    js/theme.js         applies the chosen look before first paint (plain script)
    css/studio.css      Estrada Designs theme
    vendor/three.module.min.js   three.js r160 (MIT)
    fonts/              Barlow + Barlow Condensed (SIL OFL), self-hosted
wrangler.jsonc          Cloudflare Workers static-assets config
package.json            pins Wrangler (+ package-lock.json); npm scripts: deploy, check:cloudflare, dev
.github/workflows/ci.yml  CI: Cloudflare compatibility + browser QA
tests/                  QA suite + Cloudflare-like local server
deploy/deploy.sh        optional S3 + CloudFront upload
```

Each page creates its model and simulation and hands them to `createTeardown()` in `core.js`, which does everything else. To add a machine, copy a page, give it its own `body` class and accent in `site.css`, and write `assets/js/<machine>.js`.

## QA

`tests/` holds a browser test suite (Playwright, 108 checks) and a local server that mimics Cloudflare: it applies `_headers`, serves pretty URLs, and returns `404.html` for unknown paths. Run it locally before merging. It isn't part of GitHub CI, because GitHub's runners have no GPU and 3D timing checks there were unreliable.

```
pip install -r tests/requirements.txt && python -m playwright install chromium
python3 tests/qa_server.py public 8770 &
python3 tests/qa.py http://127.0.0.1:8770      # screenshots go to qa-artifacts/
QA_CPU_THROTTLE=6 python3 tests/qa.py ...     # rehearse a slow machine
```

It covers all three pages and the 404 page:
- no JS errors, failed requests or CSP violations, and the 3D view renders
- every part isolates, plus explode, play/pause, speed, keyboard shortcuts, tour (manual and idle start) and sound
- the engine's stepping and rpm
- the watch's crown, date and time setting, winding and real-time clock
- the guitar's caption and labels
- the studio/classic switch and the CAD view
- no sideways scroll and full-size touch targets at phone width
