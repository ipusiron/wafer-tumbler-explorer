"""Capture the key tab with the matching key in (wafers, keyway, turned), the compare tab
(one wafer upside down), the count tab (100,000 key differs), the tools tab (two wafers
set with the hook and the hint; the diamond raking, with the wrench in the front view),
Learn (the cards on the picks) and Quiz (one question answered), in Japanese and English.

Requires an existing Python Playwright installation and Chromium browser.
No dependencies are installed and no external requests are allowed.
Usage: python scripts/capture-screenshots.py --out assets
"""
from argparse import ArgumentParser
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect


def main():
    root = Path(__file__).resolve().parent.parent
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=root / 'assets', help='Output directory for the PNG files.')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / 'en').mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        try:
            for lang in ('ja', 'en'):
                context = browser.new_context(viewport={'width': 1280, 'height': 1200}, color_scheme='light', reduced_motion='reduce')
                context.route('**/*', lambda route: route.continue_() if urlparse(route.request.url).scheme in ('file', 'data') else route.abort())
                page = context.new_page()
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
                page.goto((root / 'index.html').as_uri() + '?lang=' + lang)
                expect(page.locator('html')).to_have_attribute('lang', lang)
                destination = args.out / ('en' if lang == 'en' else '')
                # Key B all the way in: all five wafers line up and the plug can turn.
                page.locator('#key-B').click()
                page.locator('#key-action').click()
                expect(page.locator('#panel-key')).to_have_attribute('data-insertion', '1')
                expect(page.locator('#panel-key')).to_have_attribute('data-angle', '0')
                expect(page.locator('#alignment')).to_contain_text('5/5')
                page.mouse.move(0, 0)
                page.locator('#panel-key > .card').screenshot(path=str(destination / 'screenshot1.png'), caret='initial')
                # The front view shows the keyway: the ends of the wafers above and below.
                page.locator('#look-row').click()
                expect(page.locator('#panel-key')).to_have_attribute('data-look', 'keyway')
                page.mouse.move(0, 0)
                page.locator('#panel-key > .card').screenshot(path=str(destination / 'screenshot3.png'), caret='initial')
                page.locator('#look-row').click()
                expect(page.locator('#panel-key')).to_have_attribute('data-look', 'wafer')
                # Turned: the front view shows the plug at 90 degrees.
                page.locator('#turn-action').click()
                expect(page.locator('#panel-key')).to_have_attribute('data-angle', '90')
                page.mouse.move(0, 0)
                page.locator('#panel-key > .card').screenshot(path=str(destination / 'screenshot2.png'), caret='initial')
                # Compare keys: wafer 3 put in upside down, with a key cut on one edge per wafer.
                page.locator('#tab-compare').click()
                expect(page.locator('#panel-compare')).to_be_visible()
                page.locator('#change-kind-split').click()
                page.locator('#change-number-2').click()
                page.locator('#change-flip').click()
                expect(page.locator('#change-flip')).to_have_attribute('aria-pressed', 'true')
                expect(page.locator('#change-title')).to_contain_text('4/5')
                page.mouse.move(0, 0)
                page.locator('#panel-compare > .card').screenshot(path=str(destination / 'screenshot4.png'), caret='initial')
                # Count key differs: each wafer either way up, with a key cut on one edge per wafer.
                page.locator('#tab-count').click()
                expect(page.locator('#panel-count')).to_be_visible()
                page.locator('#count-orientation-free').click()
                page.locator('#count-keyType-split').click()
                expect(page.locator('#count-title')).to_contain_text('100,000')
                page.mouse.move(0, 0)
                page.locator('#panel-count > .card').screenshot(path=str(destination / 'screenshot5.png'), caret='initial')
                # Open with tools: with tension and the hint, wafers 3 and 1 stay
                # (layout A, clockwise), and the pick is at wafer 4, pinched next.
                page.locator('#tab-tool').click()
                expect(page.locator('#panel-tool')).to_be_visible()
                page.locator('#tool-tension').check(force=True)
                page.locator('#tool-hint').check(force=True)
                for index, key in ((2, 'ArrowDown'), (0, 'ArrowDown')):
                    circle = page.locator(f'[data-tool-wafer="{index}"]')
                    circle.focus()
                    for _ in range(4):
                        circle = page.locator(f'[data-tool-wafer="{index}"]')
                        circle.press(key)
                page.locator('[data-tool-wafer="3"]').press('Enter')
                expect(page.locator('#tool-title')).to_contain_text('2/5')
                page.mouse.move(0, 0)
                page.locator('#panel-tool > .card').screenshot(path=str(destination / 'screenshot6.png'), caret='initial')
                # The diamond raking: drawn in from outside the lock and pressed down, held there.
                page.locator('#tool-reset').click()
                page.locator('#tool-kind-diamond').click()
                page.locator('#tool-tension').check(force=True)
                side = page.locator('#tool-side')
                tip = page.evaluate("""() => { const s = document.getElementById('tool-side'), t = s.querySelector('[data-part=tool-assembly]'), m = s.getScreenCTM();
                  const p = new DOMPoint(Number(t.dataset.tipX) - 30, Number(t.dataset.tipY)).matrixTransform(m);
                  return [p.x, p.y, m.a * Number(s.dataset.toolScaleX), m.d * Number(s.dataset.toolScaleY)]; }""")
                x, y, ux, uy = tip
                page.mouse.move(x, y); page.mouse.down()
                for k in range(1, 12):
                    page.mouse.move(x + ux * 8 * k, y)
                page.mouse.move(x + ux * 88, y + max(uy, 10) * 0.8)
                page.mouse.move(x + ux * 88, y + max(uy, 10) * 1.6)
                expect(page.locator('#panel-tool[data-press="down"]')).to_have_count(1)
                page.locator('#panel-tool > .card').screenshot(path=str(destination / 'screenshot7.png'), caret='initial')
                page.mouse.up()
                expect(side).to_be_visible()
                # Learn: the cards on the picks (from the hook to the snake rake).
                page.locator('#tab-learn').click()
                expect(page.locator('#theory-14')).to_be_visible()
                first, last = page.locator('#theory-14').bounding_box(), page.locator('#theory-18').bounding_box()
                group = page.locator('#panel-learn').bounding_box()
                page.mouse.move(0, 0)
                page.screenshot(path=str(destination / 'screenshot8.png'), full_page=True, caret='initial',
                                clip={'x': group['x'], 'y': first['y'] - 8, 'width': group['width'], 'height': last['y'] + last['height'] - first['y'] + 16})
                # Quiz: the first question answered right.
                page.locator('#tab-quiz').click()
                page.locator('#quiz-opt-0-0').click()
                expect(page.locator('#quiz-q-0[data-result="right"]')).to_have_count(1)
                q0, q2 = page.locator('#quiz-q-0').bounding_box(), page.locator('#quiz-q-2').bounding_box()
                page.mouse.move(0, 0)
                page.screenshot(path=str(destination / 'screenshot9.png'), full_page=True, caret='initial',
                                clip={'x': q0['x'] - 8, 'y': q0['y'] - 8, 'width': q0['width'] + 16, 'height': q2['y'] + q2['height'] - q0['y'] + 16})
                if errors:
                    raise RuntimeError('\n'.join(errors))
                context.close()
        finally:
            browser.close()
    print('Created screenshot1.png to screenshot9.png, plus their en/ versions.')


if __name__ == '__main__':
    main()
