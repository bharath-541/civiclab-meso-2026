"""Reproducible technical evaluation in real Chrome/Chromium (no human subjects).
Run: CHROMIUM_EXECUTABLE="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" python3 evaluate.py
Starts and stops a separate Node server on port 8092 and writes artifacts to browser-evidence/.
"""
import csv
import json
import os
import pathlib
import platform
import statistics
import subprocess
import time
from playwright.sync_api import sync_playwright, expect

ROOT = pathlib.Path(__file__).resolve().parent
E = ROOT / 'browser-evidence'
E.mkdir(exist_ok=True)
PORT = 8092
BASE = f'http://127.0.0.1:{PORT}'
tests = []
timings = []


def check(name, ok, detail=''):
    tests.append({'test': name, 'status': 'PASS' if ok else 'FAIL', 'detail': detail})
    if not ok:
        print('FAIL', name, detail, flush=True)


def measure(kind, t0, trial):
    timings.append({'metric': kind, 'trial': trial, 'ms': round((time.perf_counter() - t0) * 1000, 3)})


def room_select(page, i):
    page.locator(f'[data-scenario="{i}"]').click()
    expect(page.locator(f'[data-scenario="{i}"]')).to_have_attribute('aria-current', 'step')


def connected(page):
    expect(page.locator('#connection')).to_have_text('Connected', timeout=5000)


def openpage(ctx, room):
    p = ctx.new_page()
    p.goto(BASE)
    connected(p)
    p.locator('#room').fill(room)
    p.locator('#join').click()
    connected(p)
    return p


def run():
    env = os.environ.copy()
    env['PORT'] = str(PORT)
    server = subprocess.Popen(['node', str(ROOT / 'server.js')], cwd=ROOT, env=env, stdout=subprocess.PIPE, text=True)
    try:
        assert 'running' in server.stdout.readline()
        with sync_playwright() as p:
            exe = os.environ.get('CHROMIUM_EXECUTABLE')
            if not exe:
                mac_chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
                if os.path.exists(mac_chrome):
                    exe = mac_chrome
            browser = p.chromium.launch(headless=True, executable_path=exe, args=['--no-sandbox'])
            meta = {
                'node': subprocess.check_output(['node', '--version'], text=True).strip(),
                'chromium': browser.version,
                'platform': platform.platform(),
                'viewport': '1280 × 900',
                'network': '127.0.0.1 loopback, no throttling',
                'poll_interval_ms': 450,
                'load_trials': 12,
                'sync_trials': 20,
                'clock': 'Python perf_counter',
                'date_utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
                'note': 'Automated real Chrome browser test clients; no human participants.'
            }
            ctx = browser.new_context(viewport={'width': 1280, 'height': 900}, device_scale_factor=1)
            errors = []
            a = openpage(ctx, 'lab')
            a.on('pageerror', lambda e: errors.append(str(e)))
            c2 = browser.new_context(viewport={'width': 1280, 'height': 900}, device_scale_factor=1)
            b = openpage(c2, 'lab')
            b.on('pageerror', lambda e: errors.append(str(e)))

            expect(a.locator('#member-count')).to_have_text('2 connected')
            check(
                'Two clients join same room',
                a.locator('#member-count').inner_text() == '2 connected'
                and b.locator('#member-count').inner_text() == '2 connected',
            )
            a.screenshot(path=E / 'scene1_signal_wait.png')
            a.locator('#scene').screenshot(path=E / 'canvas_signal_wait.png')
            a.screenshot(path=E / 'road_scene.png')

            # Test interactive Scenario 1 push-button pedestrian crossing timer -> RED vehicle / GREEN pedestrian
            t_sig = time.perf_counter()
            a.locator('#signal-btn').click()
            expect(a.locator('#sim-status')).to_contain_text('GREEN MAN', timeout=3000)
            measure('push_button_to_green_man', t_sig, 1)
            check('Push-button triggers timer and GREEN MAN phase', 'Traffic: RED' in a.locator('#sim-status').inner_text())
            a.screenshot(path=E / 'scene1_signal_walk.png')
            a.locator('#scene').screenshot(path=E / 'canvas_signal_walk.png')

            # Correct answer indices for the 5 scenarios
            correct = [0, 1, 0, 0, 0]
            for i, right in enumerate(correct):
                room_select(a, i)
                expect(b.locator(f'[data-scenario="{i}"]')).to_have_attribute('aria-current', 'step')
                if i == 2:
                    a.screenshot(path=E / 'scene3_lane_discipline.png')
                    a.locator('#scene').screenshot(path=E / 'canvas_lane.png')
                if i == 3:
                    a.locator('#barrage-btn').click()
                    expect(a.locator('#sim-status')).to_contain_text('Gates CLOSED')
                    check('Marina Barrage storm/high-tide gate toggle updates scene', 'Gates CLOSED' in a.locator('#sim-status').inner_text())
                    a.screenshot(path=E / 'scene4_marina_barrage.png')
                    a.locator('#scene').screenshot(path=E / 'canvas_barrage.png')
                if i == 4:
                    a.locator('#water-btn').click()
                    expect(a.locator('#sim-status')).to_contain_text('Borewell')
                    check('Water hardness comparison toggle updates scene', 'Borewell' in a.locator('#sim-status').inner_text())
                    a.screenshot(path=E / 'scene5_water_hardness.png')
                    a.locator('#scene').screenshot(path=E / 'canvas_water_hardness.png')

                for branch, j in [('correct', right), ('alternative', 1 - right)]:
                    a.locator('#restart').click()
                    t0 = time.perf_counter()
                    a.locator(f'[data-choice="{j}"]').click()
                    expect(a.locator('#feedback')).to_be_visible()
                    measure('choice_to_visible_feedback', t0, i * 2 + (branch == 'alternative') + 1)
                    wanted = 'Correct.' if branch == 'correct' else 'Consider this.'
                    score = '1 correct / 1 attempted' if branch == 'correct' else '0 correct / 1 attempted'
                    check(
                        f'Scenario {i + 1}: {branch} feedback and score',
                        a.locator('#feedback').inner_text().startswith(wanted) and score in a.locator('#score').inner_text(),
                        a.locator('#feedback').inner_text(),
                    )
                check(
                    f'Scenario {i + 1}: answer lock',
                    a.locator('.choice:disabled').count() == 2,
                    'Both options disabled after first answer.',
                )

            a.locator('#restart').click()
            for i, right in enumerate(correct):
                room_select(a, i)
                a.locator(f'[data-choice="{right}"]').click()
            check(
                'Five-scenario route completion',
                a.locator('#progress').get_attribute('value') == '5'
                and '5 correct / 5 attempted' in a.locator('#score').inner_text(),
            )
            check(
                'Individual score privacy',
                b.locator('#progress').get_attribute('value') == '0'
                and '0 attempted' in b.locator('#score').inner_text(),
            )
            a.screenshot(path=E / 'water_scene.png')

            a.locator('#restart').click()
            check(
                'Reset clears individual progress',
                a.locator('#progress').get_attribute('value') == '0' and a.locator('#feedback').is_hidden(),
            )
            a.locator('#ready').click()
            expect(b.locator('#ready-count')).to_have_text('1 ready to discuss')
            check('Peer readiness shared', b.locator('#ready-count').inner_text() == '1 ready to discuss')
            room_select(a, 0)
            expect(b.locator('#ready-count')).to_have_text('0 ready to discuss')
            check('Scenario switch clears readiness', b.locator('#ready-count').inner_text() == '0 ready to discuss')

            for i in range(20):
                new = (i + 1) % 5
                t0 = time.perf_counter()
                room_select(a, new)
                expect(b.locator(f'[data-scenario="{new}"]')).to_have_attribute('aria-current', 'step', timeout=5000)
                measure('selection_to_peer_confirmation', t0, i + 1)
            check(
                'Twenty peer synchronization trials',
                len([t for t in timings if t['metric'] == 'selection_to_peer_confirmation']) == 20,
            )

            c3 = browser.new_context(viewport={'width': 1280, 'height': 900})
            c = openpage(c3, 'isolated')
            c.on('pageerror', lambda e: errors.append(str(e)))
            room_select(a, 2)
            expect(b.locator('[data-scenario="2"]')).to_have_attribute('aria-current', 'step')
            check(
                'Independent room isolation',
                c.locator('[data-scenario="0"]').get_attribute('aria-current') == 'step'
                and c.locator('#member-count').inner_text() == '1 connected',
            )
            check(
                'Invalid API scenario rejected',
                a.request.post(BASE + '/api/room', data={'room': 'lab', 'id': 'tester', 'action': 'select', 'scenario': 99}).status == 400,
            )
            check(
                'Invalid room identifier rejected',
                a.request.post(BASE + '/api/room', data={'room': '../bad', 'id': 'tester', 'action': 'poll'}).status == 400,
            )

            before = a.locator('#scene').evaluate('(x)=>x.toDataURL()')
            a.locator('#rotate-right').click()
            after = a.locator('#scene').evaluate('(x)=>x.toDataURL()')
            check('Camera rotation changes projection', before != after)

            a.locator('[data-choice="0"]').focus()
            a.keyboard.press('Space')
            check('Keyboard activates a choice', a.locator('#feedback').is_visible())

            b.locator('#room').fill('isolated')
            b.locator('#join').click()
            expect(c.locator('#member-count')).to_have_text('2 connected')
            expect(a.locator('#member-count')).to_have_text('1 connected')
            check('Leave and rejoin different room', True)

            b.locator('#room').fill('lab')
            b.locator('#join').click()
            expect(a.locator('#member-count')).to_have_text('2 connected')
            expect(b.locator('[data-scenario="2"]')).to_have_attribute('aria-current', 'step')
            check('Rejoin receives current shared scenario', True)

            mobile = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
            m = openpage(mobile, 'mobile')
            m.on('pageerror', lambda e: errors.append(str(e)))
            check('Narrow viewport without horizontal page overflow', m.evaluate('document.documentElement.scrollWidth <= innerWidth'))

            check('Canvas is rendered', a.locator('#scene').evaluate('(x)=>x.getContext("2d").getImageData(500,300,1,1).data[3]') == 255)
            check('No uncaught client errors', not errors, str(errors))

            for i in range(12):
                page = browser.new_page(viewport={'width': 1280, 'height': 900})
                t0 = time.perf_counter()
                page.goto(BASE, wait_until='domcontentloaded')
                connected(page)
                measure('navigation_to_connected', t0, i + 1)
                page.close()
            check('Twelve load trials', len([t for t in timings if t['metric'] == 'navigation_to_connected']) == 12)
            browser.close()

        summary = {}
        for name in sorted({t['metric'] for t in timings}):
            v = [t['ms'] for t in timings if t['metric'] == name]
            summary[name] = {
                'n': len(v),
                'median_ms': round(statistics.median(v), 2),
                'min_ms': round(min(v), 2),
                'max_ms': round(max(v), 2),
                'mean_ms': round(statistics.mean(v), 2),
            }
        result = {
            'environment': meta,
            'functional_checks': tests,
            'passed': sum(t['status'] == 'PASS' for t in tests),
            'total': len(tests),
            'timing_summary': summary,
        }
        (E / 'results.json').write_text(json.dumps(result, indent=2))
        for name, rows in [('functional_tests.csv', tests), ('timings.csv', timings)]:
            with (E / name).open('w', newline='') as f:
                writer = csv.DictWriter(f, fieldnames=list(rows[0]))
                writer.writeheader()
                writer.writerows(rows)
        print(json.dumps(result, indent=2))
        if result['passed'] != result['total']:
            raise SystemExit(1)
    finally:
        server.terminate()
        server.wait(timeout=5)


if __name__ == '__main__':
    run()
