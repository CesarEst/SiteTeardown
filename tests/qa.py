"""Browser QA for the Teardowns site. Run against qa_server.py (Cloudflare-like headers, 404s).

Usage:  python3 tests/qa.py [BASE_URL]
Env:    QA_OUT           folder for screenshots (default: qa-artifacts)
        QA_CHROME        path to a Chrome/Chromium binary (default: Playwright's bundled Chromium)
        QA_CPU_THROTTLE  slow the CPU down N times, e.g. 6, to rehearse slow CI machines
        QA_ONLY          run only some groups, e.g. QA_ONLY=guitar,theme
Every check waits for its condition (up to a timeout) instead of sleeping a fixed time,
so results don't depend on how fast the machine renders. Exit code is non-zero on any failure."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8770'
OUT = os.environ.get('QA_OUT', 'qa-artifacts'); os.makedirs(OUT, exist_ok=True)
THROTTLE = float(os.environ.get('QA_CPU_THROTTLE', '0') or 0)
WAIT = 15000  # ms: default time a condition may take to become true
results = []

def check(name, ok, detail=''):
    results.append((bool(ok), name, detail)); print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail and not ok else ''), flush=True)

INIT = """window.__csp=[];document.addEventListener('securitypolicyviolation',e=>window.__csp.push(e.violatedDirective+' '+e.blockedURI));
window.__t=s=>(document.querySelector(s)?.textContent||'').trim();"""
ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']

async def new_page(b, w=1440, h=980):
    pg = await b.new_page(viewport={'width': w, 'height': h})
    pg.errs, pg.bad = [], []
    pg.on('pageerror', lambda e: pg.errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: pg.errs.append('console: ' + m.text) if m.type == 'error' else None)
    pg.on('requestfailed', lambda r: pg.bad.append(f'failed {r.url}'))
    pg.on('response', lambda r: pg.bad.append(f'{r.status} {r.url}') if r.status >= 400 and not r.url.endswith('/nope') else None)
    await pg.add_init_script(INIT)
    if THROTTLE > 1:
        cdp = await pg.context.new_cdp_session(pg); await cdp.send('Emulation.setCPUThrottlingRate', {'rate': THROTTLE})
    return pg

async def until(pg, js, arg=None, timeout=WAIT):
    """Wait until a JS predicate is true in the page. Returns True/False instead of raising.
    Plain expressions are wrapped as functions: Playwright evaluates bare expression strings
    with eval(), which the site's Content-Security-Policy (rightly) blocks while polling."""
    if '=>' not in js: js = f'()=>({js})'
    try: await pg.wait_for_function(js, arg=arg, timeout=timeout); return True
    except Exception: return False

async def text_is(pg, sel, val, timeout=WAIT):
    return await until(pg, '([s,v])=>__t(s)===v', [sel, val], timeout)

async def text_changes(pg, sel, old, timeout=WAIT):
    return await until(pg, '([s,v])=>__t(s)!==""&&__t(s)!==v', [sel, old], timeout)

async def txt(pg, sel): return (await pg.text_content(sel) or '').strip()

async def loaded(pg):
    return await until(pg, "!document.getElementById('load')", timeout=60000)

async def canvas_variance(pg):
    # WebGL canvases can't be read back after presenting, so measure a screenshot of the stage instead
    from PIL import Image, ImageStat; import io
    img = Image.open(io.BytesIO(await pg.locator('#cv').screenshot())).convert('L').resize((96, 96))
    return ImageStat.Stat(img).var[0]

async def common(pg, name, order_len):
    check(f'{name}: loader removed after first frame', await loaded(pg))
    await pg.wait_for_timeout(1500)
    v = await canvas_variance(pg); check(f'{name}: 3D canvas draws something', v > 50, f'variance {v:.0f}')
    check(f'{name}: parts list has every part + Show all', await pg.locator('#plist .b').count() == order_len + 1)
    check(f'{name}: one label per part', await pg.locator('#labels .lbl').count() == order_len)
    check(f'{name}: readouts filled', await until(pg, "[...document.querySelectorAll('#dl dd')].every(d=>d.textContent.trim())"))
    check(f'{name}: caption shows a phase', await until(pg, "__t('#caps').length>10"))
    # every part isolates and fills its live line
    names = [(await b.text_content()).strip() for b in await pg.locator('#plist .b').all()][:-1]
    bad = []
    for i, n in enumerate(names):
        await pg.locator('#plist .b').nth(i).click()
        ok = await until(pg, "([n,i])=>__t('#pd h3')===n&&__t('#pnow')!==''&&document.querySelectorAll('#plist .b')[i].getAttribute('aria-pressed')==='true'", [n, i])
        if not ok: bad.append(n)
    check(f'{name}: each part isolates with a live readout', not bad, ', '.join(bad))
    await pg.wait_for_timeout(800); await pg.screenshot(path=f'{OUT}/{name}-isolate.png')
    await pg.click('#plist .b >> text=Show all')
    check(f'{name}: Show all clears focus', await text_is(pg, '#pd h3', 'Pick a part'))
    # explode via button, slider and keyboard
    await pg.click('#exp')
    check(f'{name}: Take apart → 100% and button says Put back', await text_is(pg, '#exo', '100%') and await text_is(pg, '#exp', 'Put back'))
    check(f'{name}: labels shown when exploded', await until(pg, "n=>document.querySelectorAll('#labels .lbl.on').length>=n", order_len - 1))
    await pg.wait_for_timeout(1500); await pg.screenshot(path=f'{OUT}/{name}-exploded.png')
    await pg.keyboard.press('e')
    check(f'{name}: E key puts it back', await text_is(pg, '#exo', '0%'))
    await pg.fill('#ex', '50'); await pg.dispatch_event('#ex', 'input')
    check(f'{name}: explode slider drives output', await text_is(pg, '#exo', '50%'))
    await pg.fill('#ex', '0'); await pg.dispatch_event('#ex', 'input')
    # play / pause: button and Space (with focus on the page, not a button)
    await pg.click('#play'); check(f'{name}: Pause button → Play', await text_is(pg, '#play', 'Play'))
    await pg.click('h1'); await pg.keyboard.press(' ')
    check(f'{name}: Space resumes', await text_is(pg, '#play', 'Pause'))
    # Space on a focused button must toggle exactly once
    await pg.focus('#play'); await pg.keyboard.press(' ')
    once = await text_is(pg, '#play', 'Play'); await pg.wait_for_timeout(800)
    check(f'{name}: Space on focused button toggles once', once and (await txt(pg, '#play')) == 'Play')
    await pg.click('#play'); await text_is(pg, '#play', 'Pause')
    # speed segment
    segs = await pg.locator('#spd .b').all()
    await segs[1].click()
    check(f'{name}: speed buttons set aria-pressed', await until(pg, "()=>{const b=document.querySelectorAll('#spd .b');return b[1].getAttribute('aria-pressed')==='true'&&b[0].getAttribute('aria-pressed')==='false'}"))
    await segs[0].click()
    # show the working part
    await pg.click('#work')
    check(f'{name}: Show the working part focuses a part', await until(pg, "__t('#pd h3')!=='Pick a part'"))
    await pg.keyboard.press('Escape')
    check(f'{name}: Escape clears focus', await text_is(pg, '#pd h3', 'Pick a part'))
    # sound toggle
    await pg.click('#snd')
    check(f'{name}: sound toggles on', await text_is(pg, '#snd', 'Sound on') and (await pg.get_attribute('#snd', 'aria-pressed')) == 'true')
    await pg.click('#snd'); await text_is(pg, '#snd', 'Sound off')
    # tour on/off
    await pg.click('#tour')
    check(f'{name}: Tour starts (tag visible, caption says Tour)', await until(pg, "!document.getElementById('tourtag').hidden&&__t('#capb')==='Tour'"))
    await pg.mouse.click(700, 400)
    check(f'{name}: touching the stage hands control back', await until(pg, "document.getElementById('tourtag').hidden"))
    await pg.keyboard.press('Escape')

def deg(s): return int(s.split('°')[0].replace(',', ''))

async def engine(b):
    pg = await new_page(b)
    r = await pg.goto(BASE + '/'); await loaded(pg)
    h = r.headers
    check('engine: 200 + CSP + nosniff + no-cache', r.status == 200 and 'default-src' in h.get('content-security-policy', '') and h.get('x-content-type-options') == 'nosniff' and h.get('cache-control') == 'no-cache')
    await pg.wait_for_timeout(1500); await pg.screenshot(path=f'{OUT}/engine-home.png')
    a0 = await txt(pg, '#dl dd[data-k=th]')
    check('engine: crank turns over time', await text_changes(pg, '#dl dd[data-k=th]', a0), a0)
    await common(pg, 'engine', 11)
    await pg.click('#play'); await text_is(pg, '#play', 'Play')
    before = await txt(pg, '#dl dd[data-k=ph]'); await pg.click('#fw')
    ok = await until(pg, "b=>__t('#dl dd[data-k=ph]')!==b", before)
    after = await txt(pg, '#dl dd[data-k=ph]')
    check('engine: +5° steps the cycle by 5°', ok and (deg(after) - deg(before)) % 720 == 5, f'{before} → {after}')
    await pg.keyboard.press('ArrowLeft')
    check('engine: ← steps back 5°', await text_is(pg, '#dl dd[data-k=ph]', before))
    await pg.fill('#rpm', '3000'); await pg.dispatch_event('#rpm', 'input')
    check('engine: rpm slider updates output and firings', await text_is(pg, '#rpmo', '3,000 rpm') and await text_is(pg, '#dl dd[data-k=f]', '1,500'))
    check('engine: indicated power shown', (await txt(pg, '#dl dd[data-k=W]')).endswith('kW'))
    check('engine: no JS errors', not pg.errs, '; '.join(pg.errs[:3]))
    check('engine: no failed requests', not pg.bad, '; '.join(pg.bad[:3]))
    csp = await pg.evaluate('window.__csp'); check('engine: no CSP violations', not csp, json.dumps(csp))
    await pg.click('.nav a >> text=Automatic watch'); await pg.wait_for_load_state('load')
    check('engine: nav link reaches the watch page', pg.url.endswith('/watch.html') and (await pg.title()) == 'Watch Teardown')
    await pg.close()

async def watch(b):
    pg = await new_page(b)
    r = await pg.goto(BASE + '/watch'); await loaded(pg)
    check('watch: pretty URL /watch serves the page', r.status == 200 and (await pg.title()) == 'Watch Teardown')
    await pg.wait_for_timeout(1500); await pg.screenshot(path=f'{OUT}/watch-home.png')
    t0 = await txt(pg, '#dl dd[data-k=t]')
    check('watch: watch time ticks forward in real time', await text_changes(pg, '#dl dd[data-k=t]', t0), t0)
    t1 = await txt(pg, '#dl dd[data-k=t]')
    local = await pg.evaluate("()=>{const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}")
    check('watch: shows the visitor’s local time', t1[:5] == local or t0[:5] == local, f'{t1} vs {local}')
    await common(pg, 'watch', 14)
    # crown positions
    await pg.click('#crown')
    check('watch: crown pos 1 → step buttons become days', await text_is(pg, '#fw', '+1 day'))
    check('watch: crown readout says Date setting', await text_is(pg, '#dl dd[data-k=c]', 'Date setting'))
    await pg.click('#plist .b >> text=Date wheel'); await text_is(pg, '#pd h3', 'Date wheel')
    await until(pg, "__t('#pnow')!==''"); d0 = await txt(pg, '#pnow'); await pg.click('#fw')
    check('watch: +1 day advances the date wheel', await until(pg, "d=>__t('#pnow').split(' ')[1]!==d.split(' ')[1]", d0), d0[:14])
    await pg.click('#bk'); await pg.keyboard.press('Escape'); await text_is(pg, '#pd h3', 'Pick a part')
    await pg.click('#crown')
    check('watch: crown pos 2 → Time setting, button says Push the crown in', await text_is(pg, '#dl dd[data-k=c]', 'Time setting') and await text_is(pg, '#crown', 'Push the crown in'))
    s0 = await txt(pg, '#dl dd[data-k=t]'); await pg.wait_for_timeout(2500); s1 = await txt(pg, '#dl dd[data-k=t]')
    check('watch: seconds stop while setting the time (hacking)', s0 == s1, f'{s0} → {s1}')
    await pg.click('#fw')
    check('watch: +1 min moves the time a minute', await text_changes(pg, '#dl dd[data-k=t]', s1), s1)
    await pg.click('#bk'); await text_changes(pg, '#dl dd[data-k=t]', await txt(pg, '#dl dd[data-k=t]'), 5000)
    await pg.click('h1'); await pg.keyboard.press('c')
    check('watch: C key returns crown to pushed in', await text_is(pg, '#dl dd[data-k=c]', 'Pushed in') and await text_is(pg, '#fw', '+1 beat'))
    # winding
    r0 = float((await txt(pg, '#dl dd[data-k=r]')).split(' ')[0]); await pg.click('#wind'); await pg.keyboard.press('w')
    check('watch: Wind it spins the rotor', await until(pg, "parseInt(__t('#dl dd[data-k=o]').replace(/,/g,''))>5"), await txt(pg, '#dl dd[data-k=o]'))
    check('watch: rotor winds the mainspring (reserve rises)', await until(pg, "r=>parseFloat(__t('#dl dd[data-k=r]'))>r", r0, 30000), f'{r0} → {await txt(pg, "#dl dd[data-k=r]")}')
    # beats: 7 steps of one beat = one second on the dial
    await pg.click('#play'); await text_is(pg, '#play', 'Play'); b0 = await txt(pg, '#dl dd[data-k=t]')
    for _ in range(7): await pg.click('#fw')
    check('watch: 7 beats = 1 second on the dial', await text_changes(pg, '#dl dd[data-k=t]', b0), b0)
    await pg.click('#play')
    # time of day slider
    await pg.fill('#tod', '615'); await pg.dispatch_event('#tod', 'input'); await pg.click('h1')
    check('watch: time-of-day slider sets 10:15', await until(pg, "__t('#dl dd[data-k=t]').startsWith('10:15')"), await txt(pg, '#dl dd[data-k=t]'))
    gv = await pg.evaluate("document.getElementById('gauge').value"); check('watch: power-reserve gauge tracks the reserve', 0 < gv <= 72, str(gv))
    check('watch: no JS errors', not pg.errs, '; '.join(pg.errs[:3]))
    check('watch: no failed requests', not pg.bad, '; '.join(pg.bad[:3]))
    csp = await pg.evaluate('window.__csp'); check('watch: no CSP violations', not csp, json.dumps(csp))
    await pg.click('.nav a >> text=Four-stroke engine'); await pg.wait_for_load_state('load')
    check('watch: nav link reaches the engine page', (await pg.title()) == 'Four-Stroke Teardown')
    await pg.close()

async def guitar(b):
    pg = await new_page(b)
    r = await pg.goto(BASE + '/guitar')
    check('guitar: pretty URL /guitar serves the page', r.status == 200 and (await pg.title()) == 'Guitar Teardown')
    check('guitar: loader removed after first frame', await loaded(pg))
    await pg.wait_for_timeout(1500); await pg.screenshot(path=f'{OUT}/guitar-home.png')
    v = await canvas_variance(pg); check('guitar: 3D canvas draws something', v > 50, f'variance {v:.0f}')
    check('guitar: menu marks Guitar as the current page', (await pg.get_attribute('.nav a >> text=Guitar', 'aria-current')) == 'page')
    check('guitar: caption is filled (no empty box)', await until(pg, "__t('#capb')!==''&&__t('#caps').length>10"))
    n = await pg.locator('#plist .b').count(); nl = await pg.locator('#labels .lbl').count()
    check('guitar: parts list has every part + Show all', n == nl + 1 and nl >= 9, f'{n} buttons, {nl} parts')
    names = [(await x.text_content()).strip() for x in await pg.locator('#plist .b').all()][:-1]
    bad = []
    for i, nm in enumerate(names):
        await pg.locator('#plist .b').nth(i).click()
        if not await until(pg, "n=>__t('#pd h3')===n&&__t('#pnow')!==''&&__t('#capb')===n", nm): bad.append(nm)
    check('guitar: each part isolates, with its name in the caption', not bad, ', '.join(bad))
    await pg.keyboard.press('Escape'); await pg.click('#exp')
    check('guitar: Take apart works and the caption says so', await text_is(pg, '#exo', '100%') and await text_is(pg, '#capb', 'Taken apart'))
    check('guitar: labels shown when exploded', await until(pg, "document.querySelectorAll('#labels .lbl.on').length>=document.querySelectorAll('#labels .lbl').length-1"))
    await pg.wait_for_timeout(1500); await pg.screenshot(path=f'{OUT}/guitar-exploded.png')
    await pg.keyboard.press('e'); check('guitar: E key puts it back', await text_is(pg, '#exo', '0%'))
    await pg.click('#tour'); check('guitar: tour caption shows', await until(pg, "__t('#capb')==='Tour'&&__t('#caps')!==''"))
    check('guitar: no JS errors', not pg.errs, '; '.join(pg.errs[:3]))
    check('guitar: no failed requests', not pg.bad, '; '.join(pg.bad[:3]))
    csp = await pg.evaluate('window.__csp'); check('guitar: no CSP violations', not csp, json.dumps(csp))
    await pg.close()

async def theme(b):
    pg = await new_page(b)
    await pg.goto(BASE + '/'); await loaded(pg)
    check('theme: studio look is set before first paint (html.studio)', await pg.evaluate("document.documentElement.classList.contains('studio')"))
    check('theme: brand reads Estrada Designs', (await pg.locator('.nav .brand').inner_text()).strip() == 'Estrada Designs')
    cad = pg.locator('.nav .b >> text=Technical CAD')
    await cad.click()
    check('theme: CAD toggle switches to wireframe view', await until(pg, "document.documentElement.classList.contains('cad')") and await text_is(pg, '.nav-b[aria-pressed]', 'Photorealistic'))
    await pg.locator('.nav-b[aria-pressed]').click()
    await pg.click('.nav .b >> text=Switch to Classic'); await pg.wait_for_load_state('load'); await loaded(pg)
    check('theme: Classic mode drops the studio look and brand', not await pg.evaluate("document.documentElement.classList.contains('studio')") and (await pg.locator('.nav .brand').inner_text()).strip() == 'Teardowns')
    check('theme: Classic mode hides the CAD toggle, keeps the Guitar link', await pg.locator('.nav-b[aria-pressed]').count() == 0 and await pg.locator('.nav a >> text=Guitar').count() == 1)
    await pg.click('.nav .b >> text=Switch to New'); await pg.wait_for_load_state('load'); await loaded(pg)
    check('theme: switching back restores the studio look', await pg.evaluate("document.documentElement.classList.contains('studio')"))
    check('theme: no JS errors', not pg.errs, '; '.join(pg.errs[:3]))
    await pg.close()

async def idle_tour(b):
    pg = await new_page(b)
    await pg.goto(BASE + '/watch.html'); await loaded(pg)
    check('watch: guided tour starts on its own after 15 s idle', await until(pg, "!document.getElementById('tourtag').hidden", timeout=45000))
    check('watch: tour advances to the next step', await text_is(pg, '#pd h3', 'Blued hands', 30000), await txt(pg, '#pd h3'))
    check('watch: no errors during tour', not pg.errs, '; '.join(pg.errs[:3]))
    await pg.close()

async def mobile(b):
    for path in ['/', '/watch.html', '/guitar.html']:
        pg = await new_page(b, 390, 844)
        await pg.goto(BASE + path); await loaded(pg); await pg.wait_for_timeout(1000)
        sw = await pg.evaluate('document.documentElement.scrollWidth')
        check(f'mobile {path}: no sideways scroll at 390 px', sw <= 390, f'scrollWidth {sw}')
        small = await pg.evaluate("""()=>[...document.querySelectorAll('button,input')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<38).map(e=>e.id||e.textContent).slice(0,5)""")
        check(f'mobile {path}: touch targets ≥ 38 px (buttons, sliders)', not small, str(small))
        await pg.screenshot(path=f'{OUT}/mobile{path.replace("/", "-")}.png')
        check(f'mobile {path}: no errors', not pg.errs, '; '.join(pg.errs[:3]))
        await pg.close()

async def notfound(b):
    pg = await new_page(b)
    r = await pg.goto(BASE + '/nope')
    check('404: unknown path returns 404 with the not-found page', r.status == 404 and 'Nothing to take apart' in await pg.content())
    bg = await pg.evaluate("getComputedStyle(document.body).backgroundColor")
    check('404: styles load from a nested path (classic or studio background)', bg in ('rgb(17, 19, 23)', 'rgb(11, 16, 24)'), bg)
    await pg.click('main >> text=automatic watch'); await pg.wait_for_load_state('load')
    check('404: links lead back into the site', (await pg.title()) == 'Watch Teardown')
    check('404: no failed requests', not [x for x in pg.bad if '/nope' not in x], '; '.join(pg.bad[:3]))
    await pg.close()

async def main():
    async with async_playwright() as p:
        chrome = os.environ.get('QA_CHROME')
        b = await p.chromium.launch(**({'executable_path': chrome} if chrome else {}), args=ARGS)
        only = {x.strip() for x in os.environ.get('QA_ONLY', '').split(',') if x.strip()}
        for t in (engine, watch, guitar, theme, mobile, notfound, idle_tour):
            if only and t.__name__ not in only: continue
            try: await t(b)
            except Exception as e: check(f'{t.__name__}: ran without crashing', False, repr(e)[:300])
        await b.close()
    f = [r for r in results if not r[0]]
    print(f'\n{len(results)-len(f)}/{len(results)} checks passed')
    for ok, n, d in f: print('FAILED:', n, d)
    sys.exit(1 if f else 0)
asyncio.run(main())
