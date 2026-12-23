"""Theme audit for src/index.css  —  run from the project root:

    python3 theme_audit.py                 # all themes
    python3 theme_audit.py pharaonic       # one theme

Checks (per theme): WCAG text contrast of the chrome/text token pairs, and
perceptual separation (CIE76 dE) between adjacent surfaces, plus optional
category chip tokens (--cat-<type>-base / -text).
Later blocks for the same [data-theme] override earlier ones (like CSS).
Acceptance: no "FAIL" and no "INVISIBLE" lines.
Contrast thresholds are WCAG; the dE bands (<3 invisible, 3-6 weak, >=6 clear)
are a working heuristic, not a standard.
"""
import re, math, sys

css = open('src/index.css', encoding='utf-8').read()
themes = {}
for m in re.finditer(r'(?:(?::root,\s*)?\[data-theme="(\w+)"\]|^:root)\s*\{(.*?)\n\}', css, re.S | re.M):
    name = m.group(1) or 'light'
    body = m.group(2)
    themes.setdefault(name, {}).update(dict(re.findall(r'(--[\w-]+)\s*:\s*([^;]+);', body)))


def parse(c):
    c = c.strip()
    c = re.sub(r'/\*.*?\*/', '', c).strip()
    m = re.match(r'#([0-9a-fA-F]{6})$', c)
    if m:
        h = m.group(1)
        return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 1.0)
    m = re.match(r'#([0-9a-fA-F]{3})$', c)
    if m:
        h = m.group(1)
        return (int(h[0] * 2, 16), int(h[1] * 2, 16), int(h[2] * 2, 16), 1.0)
    m = re.match(r'rgba?\(([^)]+)\)', c)
    if m:
        p = [x.strip() for x in m.group(1).split(',')]
        return (float(p[0]), float(p[1]), float(p[2]), float(p[3]) if len(p) > 3 else 1.0)
    return None


def over(fg, bg):
    a = fg[3]
    return tuple(fg[i] * a + bg[i] * (1 - a) for i in range(3)) + (1.0,)


def lum(c):
    def f(v):
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4

    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])


def cr(a, b):
    la, lb = lum(a), lum(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


def lab(c):
    def f(v):
        v /= 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    r, g, b = f(c[0]), f(c[1]), f(c[2])
    X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
    Y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
    g_ = lambda t: t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116
    fx, fy, fz = g_(X), g_(Y), g_(Z)
    return (116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz))


def de(a, b):
    A, B = lab(a), lab(b)
    return math.dist(A, B)


def get(t, k, under=None):
    v = themes[t].get(k)
    if v is None:
        return None
    c = parse(v)
    if c is None:
        return None
    if c[3] < 1 and under is not None:
        c = over(c, under)
    return c


TEXT_PAIRS = [
    ('heading / surface', '--app-heading', '--app-surface', 4.5),
    ('text / surface', '--app-text', '--app-surface', 4.5),
    ('muted / surface', '--app-muted', '--app-surface', 4.5),
    ('muted-2 / surface', '--app-muted-2', '--app-surface', 4.5),
    ('muted / app-bg', '--app-muted', '--app-bg', 4.5),
    ('text-on-accent / primary (buttons)', '--app-text-on-accent', '--app-primary', 4.5),
    ('primary as text / surface', '--app-primary', '--app-surface', 4.5),
    ('gold TEXT (use --app-gold-text) / surface', '--app-gold', '--app-surface', 4.5),
    ('topbar-text / topbar', '--topbar-text', '--topbar-bg', 4.5),
    ('topbar-muted / topbar', '--topbar-muted', '--topbar-bg', 4.5),
    ('topbar-btn-text / topbar-btn', '--topbar-btn-text', '--topbar-btn-bg', 4.5),
    ('sidebar-text / sidebar', '--sidebar-text', '--sidebar-bg', 4.5),
    ('sidebar-muted / sidebar', '--sidebar-muted', '--sidebar-bg', 4.5),
    ('sidebar-active-text / active', '--sidebar-active-text', '--sidebar-active-bg', 4.5),
    ('nav-label-inactive / nav-bar', '--nav-label-inactive', '--nav-bar-bg', 4.5),
    ('nav-label-active / nav-bar', '--nav-label-active', '--nav-bar-bg', 4.5),
    ('nav-active-icon / nav-active', '--nav-active-icon', '--nav-active-bg', 3.0),
    ('tab-inactive / tab-bar', '--tab-inactive-text', '--tab-bar-bg', 4.5),
    ('tab-active-pill-text / pill', '--tab-active-pill-text', '--tab-active-bg', 4.5),
    ('success-text / surface', '--app-success-text', '--app-surface', 4.5),
    ('warning-text / surface', '--app-warning-text', '--app-surface', 4.5),
    ('danger-text / surface', '--app-danger-text', '--app-surface', 4.5),
]

SURF_PAIRS = [
    ('app-bg  vs  shell-bg', '--app-bg', '--app-shell-bg'),
    ('app-bg  vs  surface (cards)', '--app-bg', '--app-surface'),
    ('surface vs  surface-2', '--app-surface', '--app-surface-2'),
    ('app-bg  vs  SIDEBAR', '--app-bg', '--sidebar-bg'),
    ('shell   vs  SIDEBAR', '--app-shell-bg', '--sidebar-bg'),
    ('surface vs  SIDEBAR', '--app-surface', '--sidebar-bg'),
    ('SIDEBAR vs  topbar', '--sidebar-bg', '--topbar-bg'),
    ('topbar  vs  nav-bar (dock)', '--topbar-bg', '--nav-bar-bg'),
    ('app-bg  vs  nav-bar', '--app-bg', '--nav-bar-bg'),
    ('surface vs  input-bg', '--app-surface', '--app-input-bg'),
    ('surface vs  hover', '--app-surface', '--app-hover'),
    ('sheet-bg vs sheet-header', '--sheet-bg', '--sheet-header-bg'),
    ('sheet-header vs sheet-footer', '--sheet-header-bg', '--sheet-footer-bg'),
    ('sidebar vs sidebar-hover', '--sidebar-bg', '--sidebar-hover'),
]


def cat_audit(t):
    cats = {}
    for k, v in themes[t].items():
        m = re.match(r'--cat-([\w-]+)-base$', k)
        if m and f'--cat-{m.group(1)}-text' in themes[t]:
            cats[m.group(1)] = (parse(v), parse(themes[t][f'--cat-{m.group(1)}-text']))
    if not cats:
        return
    surf = get(t, '--app-surface')
    print(' -- Category chips (text on 14% tint / dE to other categories / dE to status colors) --')
    sem = {n: get(t, k) for n, k in [('success', '--app-success'), ('warning', '--app-warning'), ('danger', '--app-danger')] if get(t, k)}
    for k, (b, tx) in cats.items():
        soft = over(b[:3] + (0.14,), surf)
        r = cr(tx, soft)
        near = min((de(b, v[0]), n) for n, v in cats.items() if n != k) if len(cats) > 1 else (99, '-')
        worst = min((de(b, c), n) for n, c in sem.items()) if sem else (99, '-')
        flags = []
        if r < 4.5:
            flags.append('FAIL text contrast')
        if near[0] < 14:
            flags.append('FAIL too close to ' + near[1])
        if worst[0] < 12:
            flags.append('FAIL too close to status ' + worst[1])
        print(f'  {k:20s} contrast={r:5.2f} nearest={near[0]:5.1f}({near[1]}) status={worst[0]:5.1f}({worst[1]}) {" ".join(flags)}')


which = sys.argv[1:] or list(themes)
for t in which:
    print('=' * 74)
    print('THEME:', t)
    bg = get(t, '--app-bg')
    print(' -- Text contrast (WCAG) --')
    for lbl, fg, bgk, mn in TEXT_PAIRS:
        if fg == '--app-gold' and '--app-gold-text' in themes[t]:
            fg = '--app-gold-text'
        b = get(t, bgk, bg)
        f = get(t, fg, b) if b else None
        if f is None or b is None:
            continue
        r = cr(f, b)
        flag = '' if r >= mn else '   <-- FAIL (min %.1f)' % mn
        print(f'  {lbl:38s} {r:5.2f}{flag}')
    print(' -- Surface separation (dE: <3 invisible, 3-6 weak, >=6 clear) --')
    for lbl, a, b in SURF_PAIRS:
        base = bg
        ca = get(t, a, base)
        cb = get(t, b, ca if ca else base)
        if ca is None or cb is None:
            continue
        d = de(ca, cb)
        r = cr(ca, cb)
        tag = 'INVISIBLE' if d < 3 else ('weak' if d < 6 else 'ok')
        print(f'  {lbl:32s} dE={d:5.1f}  ratio={r:4.2f}  {tag}')
    cat_audit(t)
