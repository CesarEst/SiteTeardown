# Four-Stroke Teardown

An interactive 3D four-stroke engine you can spin, slow down and take apart while it runs.

A fully static site: plain HTML, JS and fonts with no build step, no server code and no outside requests. It runs from S3 + CloudFront (free tier) or any static host.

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

No build step. Open `index.html` in a browser, or serve the folder:

```
python3 -m http.server 8000
```

## Host on S3 + CloudFront (free tier)

Total size is about 820 KB (about 290 KB over the wire with compression), and one visit makes 8 requests. Normal traffic stays well within the CloudFront free tier.

1. **S3 bucket.** Create a bucket (any region) and leave *Block all public access* **on**. No static-website hosting is needed.
2. **CloudFront distribution.**
   - Origin: the bucket's REST endpoint (`<bucket>.s3.<region>.amazonaws.com`), with **Origin access control (OAC)**. Let CloudFront update the bucket policy, or paste the policy it gives you.
   - Viewer protocol policy: **Redirect HTTP to HTTPS**.
   - Cache policy: **CachingOptimized**. Leave **Compress objects automatically** on.
   - **Default root object: `index.html`.**
   - Price class: *Use only North America and Europe* is the cheapest if you ever go past the free tier.
   - Optional: response headers policy **SecurityHeadersPolicy**. The page needs nothing from other origins, so a strict policy is fine.
3. **Deploy.**
   ```
   BUCKET=your-bucket DISTRIBUTION_ID=E123ABC ./deploy/deploy.sh
   ```
   The script uploads `index.html` with `no-cache` and the assets with a one-day cache, then sends a single `/*` invalidation.
4. Optional: add your own domain with a free ACM certificate (request it in **us-east-1**) and a Route 53 or other DNS alias.

### Or GitHub Pages

Settings → Pages → Source: **Deploy from a branch** → `main`, `/ (root)`.

## Files

- `index.html` – page, layout and styles
- `assets/teardown.js` – the simulator (geometry, kinematics, combustion model, UI, tour)
- `assets/three.min.js` – three.js r160 (MIT licence, © three.js authors)
- `assets/fonts/` – Barlow and Barlow Condensed, self-hosted (SIL Open Font License)
- `deploy/deploy.sh` – S3 upload + CloudFront invalidation

Inspired by [elvarofficial/teardown](https://github.com/elvarofficial/teardown).
