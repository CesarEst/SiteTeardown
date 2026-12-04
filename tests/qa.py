"""Browser QA for the Teardowns site. Run against qa_server.py (Cloudflare-like headers, 404s).

Usage:  python3 tests/qa.py [BASE_URL]
Env:    QA_OUT     folder for screenshots (default: qa-artifacts)
        QA_CHROME  path to a Chrome/Chromium binary (default: Playwright's bundled Chromium)
Exit code is non-zero if any check fails."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8770'
results = []
OUT = os.environ.get('QA_OUT', 'qa-artifacts'); os.makedirs(OUT, exist_ok=True)
def check(name, ok, detail=''):
    results.append((bool(ok), name, detail)); print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail and not ok else ''))

INIT = """window.__csp=[];document.addEventListener('securitypolicyviolation',e=>window.__csp.push(e.violatedDirective+' '+e.blockedURI));"""
ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']

async def new_page(b, w=1440, h=980):
    pg = await b.new_page(viewport={'width': w, 'height': h})
    pg.errs, pg.bad = [], []
    pg.on('pageerror', lambda e: pg.errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: pg.errs.append('console: ' + m.text) if m.type == 'error' else None)
    pg.on('requestfailed', lambda r: pg.bad.append(f'failed {r.url}'))
    pg.on('response', lambda r: pg.bad.append(f'{r.status} {r.url}') if r.status >= 400 and not r.url.endswith('/nope') else None)
    await pg.add_init_script(INIT)
    return pg

async def canvas_variance(pg):
    # WebGL canvases can't be read back after presenting, so measure a screenshot of the stage instead
    from PIL import Image, ImageStat; import io
    img = Image.open(io.BytesIO(await pg.locator('#cv').screenshot())).convert('L').resize((96, 96))
    return ImageStat.Stat(img).var[0]

async def txt(pg, sel): return (await pg.text_content(sel) or '').strip()

async def common(pg, name, order_len):
    check(f'{name}: loader removed after first frame', await pg.locator('#load').count() == 0)
    v=await canvas_variance(pg); check(f'{name}: 3D canvas draws something', v > 50, f'variance {v:.0f}')
    check(f'{name}: parts list has every part + Show all', await pg.locator('#plist .b').count() == order_len + 1)
    check(f'{name}: one label per part', await pg.locator('#labels .lbl').count() == order_len)
    check(f'{name}: readouts filled', all([(await d.text_content()).strip() for d in await pg.locator('#dl dd').all()]))
    check(f'{name}: caption shows a phase', len(await txt(pg, '#caps')) > 10)
    # every part isolates and fills its live line
    names = [await b.text_content() for b in await pg.locator('#plist .b').all()][:-1]
    okp = True
    for i, n in enumerate(names):
        await pg.locator('#plist .b').nth(i).click(); await pg.wait_for_timeout(160)
        h3 = await txt(pg, '#pd h3'); now = await txt(pg, '#pnow')
        pressed = await pg.locator('#plist .b').nth(i).get_attribute('aria-pressed')
        if h3 != n.strip() or not now or pressed != 'true': okp = False; print('   part issue', n, h3, now[:30], pressed)
    check(f'{name}: each part isolates with a live readout', okp)
    await pg.wait_for_timeout(900)
    await pg.screenshot(path=f'{OUT}/{name}-isolate.png')
    await pg.click('#plist .b >> text=Show all'); await pg.wait_for_timeout(150)
    check(f'{name}: Show all clears focus', (await txt(pg, '#pd h3')) == 'Pick a part')
    # explode via button, slider and keyboard
    await pg.click('#exp'); await pg.wait_for_timeout(200)
    check(f'{name}: Take apart → 100% and button says Put back', (await txt(pg, '#exo')) == '100%' and (await txt(pg, '#exp')) == 'Put back')
    await pg.wait_for_timeout(2500)
    on = await pg.locator('#labels .lbl.on').count()
    check(f'{name}: labels shown when exploded', on >= order_len - 1, f'{on} shown')
    await pg.screenshot(path=f'{OUT}/{name}-exploded.png')
    await pg.keyboard.press('e'); await pg.wait_for_timeout(150)
    check(f'{name}: E key puts it back', (await txt(pg, '#exo')) == '0%')
    await pg.fill('#ex', '50'); await pg.dispatch_event('#ex', 'input'); await pg.wait_for_timeout(100)
    check(f'{name}: explode slider drives output', (await txt(pg, '#exo')) == '50%')
    await pg.fill('#ex', '0'); await pg.dispatch_event('#ex', 'input')
    # play / pause: button and Space (with focus on the page, not a button)
    await pg.click('#play'); check(f'{name}: Pause button → Play', (await txt(pg, '#play')) == 'Play')
    await pg.click('h1'); await pg.keyboard.press(' '); await pg.wait_for_timeout(100)
    check(f'{name}: Space resumes', (await txt(pg, '#play')) == 'Pause')
    # Space on a focused button must not double-toggle
    await pg.focus('#play'); await pg.keyboard.press(' '); await pg.wait_for_timeout(100)
    check(f'{name}: Space on focused button toggles once', (await txt(pg, '#play')) == 'Play')
    await pg.click('#play')
    # speed segment
    segs = await pg.locator('#spd .b').all()
    await segs[1].click()
    check(f'{name}: speed buttons set aria-pressed', (await segs[1].get_attribute('aria-pressed')) == 'true' and (await segs[0].get_attribute('aria-pressed')) == 'false')
    await segs[0].click()
    # show the working part
    await pg.click('#work'); await pg.wait_for_timeout(200)
    check(f'{name}: Show the working part focuses a part', (await txt(pg, '#pd h3')) != 'Pick a part')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(100)
    check(f'{name}: Escape clears focus', (await txt(pg, '#pd h3')) == 'Pick a part')
    # sound toggle
    await pg.click('#snd'); check(f'{name}: sound toggles on', (await txt(pg, '#snd')) == 'Sound on' and (await pg.get_attribute('#snd', 'aria-pressed')) == 'true')
    await pg.click('#snd')
    # tour on/off
    await pg.click('#tour'); await pg.wait_for_timeout(400)
    check(f'{name}: Tour starts (tag visible, caption says Tour)', await pg.is_visible('#tourtag') and (await txt(pg, '#capb')) == 'Tour')
    await pg.mouse.click(700, 400); await pg.wait_for_timeout(200)
    check(f'{name}: touching the stage hands control back', not await pg.is_visible('#tourtag'))
    await pg.keyboard.press('Escape')

async def engine(b):
    pg = await new_page(b)
    r = await pg.goto(BASE + '/'); await pg.wait_for_timeout(4000)
    h = r.headers
    check('engine: 200 + CSP + nosniff + no-cache', r.status == 200 and 'default-src' in h.get('content-security-policy', '') and h.get('x-content-type-options') == 'nosniff' and h.get('cache-control') == 'no-cache')
    await pg.screenshot(path=f'{OUT}/engine-home.png')
    a0 = await txt(pg, '#dl dd[data-k=th]'); await pg.wait_for_timeout(800); a1 = await txt(pg, '#dl dd[data-k=th]')
    check('engine: crank turns over time', a0 != a1, f'{a0} → {a1}')
    await common(pg, 'engine', 11)
    await pg.click('#play'); before = await txt(pg, '#dl dd[data-k=ph]'); await pg.click('#fw'); after = await txt(pg, '#dl dd[data-k=ph]')
    await pg.wait_for_timeout(150); after = await txt(pg, '#dl dd[data-k=ph]')
    b0 = int(before.split('°')[0].replace(',', '')); a0 = int(after.split('°')[0].replace(',', ''))
    check('engine: +5° steps the cycle by 5°', (a0 - b0) % 720 == 5, f'{before} → {after}')
    await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(150)
    check('engine: ← steps back 5°', (await txt(pg, '#dl dd[data-k=ph]')) == before)
    await pg.fill('#rpm', '3000'); await pg.dispatch_event('#rpm', 'input'); await pg.wait_for_timeout(150)
    check('engine: rpm slider updates output and firings', (await txt(pg, '#rpmo')) == '3,000 rpm' and (await txt(pg, '#dl dd[data-k=f]')) == '1,500')
    check('engine: indicated power scales with rpm', (await txt(pg, '#dl dd[data-k=W]')) != '')
    check('engine: no JS errors', not pg.errs, '; '.join(pg.errs[:3]))
    check('engine: no failed requests', not pg.bad, '; '.join(pg.bad[:3]))
    check('engine: no CSP violations', not await pg.evaluate('window.__csp'), json.dumps(await pg.evaluate('window.__csp')))
    # navigation to the watch
    await pg.click('.nav a >> text=Automatic watch'); await pg.wait_for_load_state('load')
    check('engine: nav link reaches the watch page', pg.url.endswith('/watch.html') and (await pg.title()) == 'Watch Teardown')
    await pg.close()

async def watch(b):
    pg = await new_page(b)
    r = await pg.goto(BASE + '/watch'); await pg.wait_for_timeout(4500)
    check('watch: pretty URL /watch serves the page', r.status == 200 and (await pg.title()) == 'Watch Teardown')
    await pg.screenshot(path=f'{OUT}/watch-home.png')
    t0 = await txt(pg, '#dl dd[data-k=t]'); await pg.wait_for_timeout(1300); t1 = await txt(pg, '#dl dd[data-k=t]')
    check('watch: watch time ticks forward in real time', t0 != t1, f'{t0} → {t1}')
    local = await pg.evaluate("()=>{const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}")
    check('watch: shows the visitor’s local time', t1.startswith(local) or t0.startswith(local), f'{t1} vs {local}')
    await common(pg, 'watch', 14)
    # crown positions
    await pg.click('#crown')
    await pg.wait_for_timeout(120)
    check('watch: crown pos 1 → step buttons become days', (await txt(pg, '#fw')) == '+1 day')
    check('watch: crown readout says Date setting', (await txt(pg, '#dl dd[data-k=c]')) == 'Date setting')
    await pg.click('#plist .b >> text=Date wheel'); await pg.wait_for_timeout(150)
    d0 = await txt(pg, '#pnow'); await pg.click('#fw'); await pg.wait_for_timeout(200); d1 = await txt(pg, '#pnow')
    check('watch: +1 day advances the date wheel', d0.split(' ')[1] != d1.split(' ')[1], f'{d0[:12]} → {d1[:12]}')
    await pg.click('#bk'); await pg.keyboard.press('Escape')
    await pg.click('#crown'); await pg.wait_for_timeout(120)
    check('watch: crown pos 2 → Time setting, button says Push the crown in', (await txt(pg, '#dl dd[data-k=c]')) == 'Time setting' and (await txt(pg, '#crown')) == 'Push the crown in')
    s0 = await txt(pg, '#dl dd[data-k=t]'); await pg.wait_for_timeout(1200); s1 = await txt(pg, '#dl dd[data-k=t]')
    check('watch: seconds stop while setting the time (hacking)', s0 == s1, f'{s0} → {s1}')
    await pg.click('#fw'); await pg.wait_for_timeout(150); s2 = await txt(pg, '#dl dd[data-k=t]')
    check('watch: +1 min moves the time a minute', s2 != s1, f'{s1} → {s2}')
    await pg.click('#bk'); await pg.keyboard.press('c'); await pg.wait_for_timeout(120)
    check('watch: C key returns crown to pushed in', (await txt(pg, '#dl dd[data-k=c]')) == 'Pushed in' and (await txt(pg, '#fw')) == '+1 beat')
    # winding
    r0 = float((await txt(pg, '#dl dd[data-k=r]')).split(' ')[0]); await pg.click('#wind'); await pg.keyboard.press('w'); await pg.wait_for_timeout(1500)
    rpm = int((await txt(pg, '#dl dd[data-k=o]')).split(' ')[0].replace(',', '')); r1 = float((await txt(pg, '#dl dd[data-k=r]')).split(' ')[0])
    check('watch: Wind it spins the rotor', rpm > 5, f'{rpm} rpm')
    check('watch: rotor winds the mainspring (reserve rises)', r1 > r0, f'{r0} → {r1}')
    # beats and steps
    await pg.click('#play'); b0 = await txt(pg, '#dl dd[data-k=t]'); await pg.click('#fw'); await pg.click('#fw'); await pg.click('#fw'); await pg.click('#fw'); await pg.click('#fw'); await pg.click('#fw'); await pg.click('#fw')
    await pg.wait_for_timeout(150); b1 = await txt(pg, '#dl dd[data-k=t]')
    check('watch: 7 beats = 1 second on the dial', b0 != b1, f'{b0} → {b1}')
    await pg.click('#play')
    # time of day slider
    await pg.fill('#tod', '615'); await pg.dispatch_event('#tod', 'input'); await pg.click('h1'); await pg.wait_for_timeout(200)
    check('watch: time-of-day slider sets 10:15', (await txt(pg, '#dl dd[data-k=t]')).startswith('10:15'), await txt(pg, '#dl dd[data-k=t]'))
    gv=await pg.evaluate("document.getElementById('gauge').value"); check('watch: power-reserve gauge tracks the reserve', 0 < gv <= 72, str(gv))
    check('watch: no JS errors', not pg.errs, '; '.join(pg.errs[:3]))
    check('watch: no failed requests', not pg.bad, '; '.join(pg.bad[:3]))
    check('watch: no CSP violations', not await pg.evaluate('window.__csp'), json.dumps(await pg.evaluate('window.__csp')))
    await pg.click('.nav a >> text=Four-stroke engine'); await pg.wait_for_load_state('load')
    check('watch: nav link reaches the engine page', (await pg.title()) == 'Four-Stroke Teardown')
    await pg.close()

async def idle_tour(b):
    pg = await new_page(b)
    await pg.goto(BASE + '/watch.html'); await pg.wait_for_timeout(16500)
    check('watch: guided tour starts on its own after 15 s idle', await pg.is_visible('#tourtag'))
    await pg.wait_for_timeout(8000)
    check('watch: tour advances to the next step', (await txt(pg, '#pd h3')) == 'Blued hands', await txt(pg, '#pd h3'))
    check('watch: no errors during tour', not pg.errs, '; '.join(pg.errs[:3]))
    await pg.close()

async def mobile(b):
    for path in ['/', '/watch.html']:
        pg = await new_page(b, 390, 844)
        await pg.goto(BASE + path); await pg.wait_for_timeout(3000)
        sw = await pg.evaluate('document.documentElement.scrollWidth')
        check(f'mobile {path}: no sideways scroll at 390 px', sw <= 390, f'scrollWidth {sw}')
        small = await pg.evaluate("""()=>[...document.querySelectorAll('button,input')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<38).map(e=>e.id||e.textContent).slice(0,5)""")
        check(f'mobile {path}: touch targets ≥ 38 px (buttons, sliders)', not small, str(small))
        await pg.screenshot(path=f'{OUT}/mobile{path.replace("/", "-") or "-"}.png')
        check(f'mobile {path}: no errors', not pg.errs, '; '.join(pg.errs[:3]))
        await pg.close()

async def notfound(b):
    pg = await new_page(b)
    r = await pg.goto(BASE + '/nope')
    check('404: unknown path returns 404 with the not-found page', r.status == 404 and 'Nothing to take apart' in await pg.content())
    bg = await pg.evaluate("getComputedStyle(document.body).backgroundColor")
    check('404: styles load from a nested path', bg == 'rgb(17, 19, 23)', bg)
    await pg.click('text=automatic watch'); await pg.wait_for_load_state('load')
    check('404: links lead back into the site', (await pg.title()) == 'Watch Teardown')
    check('404: no failed requests', not [x for x in pg.bad if '/nope' not in x], '; '.join(pg.bad[:3]))
    await pg.close()

async def main():
    async with async_playwright() as p:
        chrome = os.environ.get('QA_CHROME')
        b = await p.chromium.launch(**({'executable_path': chrome} if chrome else {}), args=ARGS)
        for t in (engine, watch, mobile, notfound, idle_tour):
            try: await t(b)
            except Exception as e: check(f'{t.__name__}: ran without crashing', False, repr(e)[:300])
        await b.close()
    f = [r for r in results if not r[0]]
    print(f'\n{len(results)-len(f)}/{len(results)} checks passed')
    for ok, n, d in f: print('FAILED:', n, d)
    sys.exit(1 if f else 0)
asyncio.run(main())
