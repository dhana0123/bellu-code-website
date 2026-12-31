"""Generates the isometric art in the Product and Solutions menus and writes it into every page.

Each product card shows one isometric prism (hexagonal or triangular) in the style of the
download cards: a near-black front face with a line icon, a coloured side face with a window
grid, a bright top face and a flat black-tint shadow, over a per-card background pattern.
Run from the repo root: python3 scripts/nav-art.py
"""
import glob
import math
import re

W, H = 300, 200
COS, SIN = math.cos(math.radians(30)), math.sin(math.radians(30))
TAN = math.tan(math.radians(30))


def f(v):
    return f"{v:.1f}"


def pts(p):
    return " ".join(f"{f(x)},{f(y)}" for x, y in p)


def iso(x, y, z, ox, oy):
    """True isometric projection: x runs down-right, y runs down-left, z up."""
    return (ox + (x - y) * COS, oy + (x + y) * SIN - z)


def poly(p, fill, extra=""):
    return f'<polygon points="{pts(p)}" fill="{fill}" {extra}/>'


# Line icons on a 24 x 24 grid, drawn on the black face.
ICONS = {
    "prompt": '<path d="M5 8l4 4-4 4M12 16h7"/>',
    "graph": '<circle cx="6" cy="7" r="2"/><circle cx="18" cy="7" r="2"/><circle cx="12" cy="17" r="2.4"/><path d="M7.6 8.4l3 6.6M16.4 8.4l-3 6.6M8 7h8"/>',
    "chart": '<path d="M5 19V12M10 19V8M15 19v-5M20 19V5M3 19h19"/>',
    "chip": '<rect x="7" y="7" width="10" height="10"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/>',
    "lock": '<rect x="5" y="11" width="14" height="10"/><path d="M8 11V7a4 4 0 0 1 8 0v4M12 15v2"/>',
}


def prism(sides, r, height, ox, oy, theme, icon, dark_cells=(1, 6, 8)):
    """Vertical prism with a regular `sides`-gon base of radius r, base centre at (0, 0, 0)."""
    start = {6: 0, 3: 30}[sides]
    angles = [start + k * 360 / sides for k in range(sides)]
    base = [(r * math.cos(math.radians(a)), r * math.sin(math.radians(a))) for a in angles]
    bottom = [iso(x, y, 0, ox, oy) for x, y in base]
    top = [iso(x, y, height, ox, oy) for x, y in base]

    shadow = poly([(x + 18, y + 6) for x, y in bottom], "rgb(0 0 0 / 10%)")
    faces = ""
    for i in range(sides):
        j = (i + 1) % sides
        m = math.radians((angles[i] + angles[i] + 360 / sides) / 2)
        nx, ny = math.cos(m), math.sin(m)
        if nx + ny <= 0.01:  # faces away from the viewer
            continue
        quad = [top[i], top[j], bottom[j], bottom[i]]
        a, b = top[i], top[j]
        ex, ey = b[0] - a[0], b[1] - a[1]
        length = math.hypot(ex, ey)
        if nx - ny < 0:
            # Left-facing: the black front face with the icon, sheared onto the face.
            faces += poly(quad, theme["front"])
            size = min(length, height) * 0.78
            faces += (
                f'<g transform="matrix({ex / length:.5f} {ey / length:.5f} 0 1 {f(a[0])} {f(a[1])})">'
                f'<g transform="translate({f((length - size) / 2)} {f((height - size) / 2)}) scale({size / 24:.3f})" '
                f'fill="none" stroke="{theme["top"]}" stroke-width="2" stroke-linecap="square">{ICONS[icon]}</g></g>'
            )
        else:
            # Right-facing: the coloured side with a window grid.
            faces += poly(quad, theme["side"])
            cols, rows = (3, 4) if length > 50 else (2, 4)
            n = 0
            for c in range(cols):
                for rw in range(rows):
                    u0, u1 = (c + 0.16) / cols, (c + 0.84) / cols
                    v0, v1 = (rw + 0.16) / rows, (rw + 0.84) / rows
                    cell = [
                        (a[0] + ex * u0, a[1] + ey * u0 + height * v0),
                        (a[0] + ex * u1, a[1] + ey * u1 + height * v0),
                        (a[0] + ex * u1, a[1] + ey * u1 + height * v1),
                        (a[0] + ex * u0, a[1] + ey * u0 + height * v1),
                    ]
                    faces += poly(cell, theme["front"] if n in dark_cells else "#ffffff")
                    n += 1
    cap = poly(top, theme["top"], f'stroke="{theme["side"]}" stroke-width="1.5" stroke-linejoin="round"')
    return shadow + faces + cap


def ghost_hex(cx, cy, s, fill):
    p = [(cx + s * math.cos(math.radians(30 + 60 * k)), cy + s * math.sin(math.radians(30 + 60 * k))) for k in range(6)]
    inner = f'M{f(cx)} {f(cy)}L{f(p[0][0])} {f(p[0][1])}M{f(cx)} {f(cy)}L{f(p[2][0])} {f(p[2][1])}M{f(cx)} {f(cy)}L{f(p[4][0])} {f(p[4][1])}'
    return poly(p, fill) + f'<path d="{inner}" fill="none"/>'


def background(kind, theme, pid):
    bg = f'<rect width="{W}" height="{H}" fill="{theme["bg"]}"/>'
    if kind == "ghost-hex":
        items = "".join(ghost_hex(x, y, s, theme["soft"]) for x, y, s in [(42, 46, 24), (262, 40, 20), (34, 156, 18), (272, 150, 16), (214, 18, 12)])
        return bg + f'<g stroke="#ffffff" stroke-opacity=".8" stroke-width="1">{items}</g>'
    if kind == "streaks":
        lines = "".join(f'<path d="M0 {f(c)} L{W} {f(c - TAN * W)}"/>' for c in range(-200, H + W, 24))
        return bg + f'<g fill="none" stroke="#ffffff" stroke-opacity=".85" stroke-width="1.4" stroke-dasharray="1 7" stroke-linecap="round">{lines}</g>'
    if kind == "dots":
        return bg + (f'<defs><pattern id="{pid}" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="{theme["side"]}" fill-opacity=".5"/></pattern></defs>'
                     f'<rect width="{W}" height="{H}" fill="url(#{pid})"/>')
    if kind == "iso-grid":
        lines = "".join(f'<path d="M0 {f(c)} L{W} {f(c + TAN * W)}M0 {f(c)} L{W} {f(c - TAN * W)}"/>' for c in range(-W, H + W, 22))
        return bg + f'<g stroke="#ffffff" stroke-opacity=".65" stroke-width="1">{lines}</g>'
    if kind == "triangles":
        tris = ""
        for x, y, s in [(46, 40, 26), (258, 46, 22), (40, 160, 20), (266, 158, 18), (150, 16, 12)]:
            p = [(x, y - s), (x + s * COS, y + s * SIN), (x - s * COS, y + s * SIN)]
            tris += poly(p, theme["soft"])
        return bg + f'<g stroke="#ffffff" stroke-opacity=".8" stroke-width="1">{tris}</g>'
    return bg


THEMES = {
    "mint":  {"bg": "#bdf5cc", "soft": "#8ee8a8", "top": "#4ade80", "side": "#22c55e", "front": "#111111"},
    "lilac": {"bg": "#ddcbff", "soft": "#c2a6fb", "top": "#b48cf5", "side": "#9b6be8", "front": "#111111"},
    "sky":   {"bg": "#d3e4ff", "soft": "#a9c9fb", "top": "#8fb8f8", "side": "#3d86e8", "front": "#111111"},
    "peach": {"bg": "#ffe4c6", "soft": "#fcc58a", "top": "#fdba74", "side": "#f08a24", "front": "#111111"},
    "pink":  {"bg": "#fbd3f2", "soft": "#f4a9e2", "top": "#f9b3ea", "side": "#ec7fd2", "front": "#111111"},
    "red":   {"bg": "#ffd9cc", "soft": "#ffbfa8", "top": "#ff9d7e", "side": "#ff4a23", "front": "#111111"},
}


def art(key, theme_name, bg_kind, shape, icon, w=W, h=H):
    theme = THEMES[theme_name]
    sides, r, height, ox, _ = shape
    oy = h / 2 + height / 2 + 4
    body = prism(sides, r, height, ox, oy, theme, icon)
    return (f'<svg viewBox="0 0 {w} {h}" preserveAspectRatio="xMidYMid slice" focusable="false">'
            f'{background(bg_kind, theme, "nav-pat-" + key)}<g class="pm-block">{body}</g></svg>')


# (sides, radius, height, origin x, origin y): the origin is the base centre on screen.
CARDS = [
    ("/#top", "Bellu Code", "Open-source AI coding agent with security built in.", "mint", "ghost-hex", (6, 66, 84, 150, 0), "prompt"),
    ("/security-intelligence-graph.html", "Security Graph", "Open graph of CVEs, packages and attacks.", "lilac", "triangles", (3, 80, 88, 150, 0), "graph"),
    ("/bellu-intel.html", "Bellu Intel", "Vulnerability intelligence console and API.", "sky", "streaks", (6, 62, 96, 150, 0), "chart"),
    ("/pricing.html", "Bellu Inference", "Model gateway for coding and security models.", "peach", "iso-grid", (3, 78, 76, 150, 0), "chip"),
    ("/contact.html", "Bellu Enterprise", "Private deployment, custom models and SLAs.", "pink", "dots", (6, 58, 104, 150, 0), "lock"),
]


def product_menu():
    cards = []
    for i, (href, name, desc, tone, bg_kind, shape, icon) in enumerate(CARDS):
        cards.append(
            f'<a class="pm-card pm-{tone}" href="{href}"><span class="pm-head"><b><i class="pm-ico" aria-hidden="true"></i>{name}</b><span>{desc}</span></span>'
            f'<span class="pm-art" aria-hidden="true">{art(str(i), tone, bg_kind, shape, icon)}</span></a>'
        )
    return ('<details class="nav-dropdown">\n            <summary>Product</summary>\n            <div class="nav-dropdown-menu nav-products">\n              '
            + "\n              ".join(cards) + "\n            </div>\n          </details>")


def featured_art():
    return art("featured", "red", "iso-grid", (6, 56, 66, 150, 150), "graph", 300, 170)


def main():
    menu = product_menu()
    feat = f'<span class="mega-art" aria-hidden="true">{featured_art()}</span>'
    for page in glob.glob("*.html"):
        text = open(page, encoding="utf-8").read()
        new = re.sub(r'<details class="nav-dropdown">\s*<summary>Product</summary>.*?</details>', lambda m: menu, text, count=1, flags=re.S)
        new = re.sub(r'<span class="mega-art" aria-hidden="true">.*?</span>(?=\s*<b>)', lambda m: feat, new, count=1, flags=re.S)
        if new != text:
            open(page, "w", encoding="utf-8").write(new)
            print("updated", page)


if __name__ == "__main__":
    main()
