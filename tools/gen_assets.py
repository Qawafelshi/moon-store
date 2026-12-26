#!/usr/bin/env python3
"""توليد صور المنتجات (SVG) + تنزيل خط Tajawal محليًا."""
import os, re, urllib.request

ROOT = "/workspace/dibo-store"
IMG = os.path.join(ROOT, "public/img")
FONTS = os.path.join(ROOT, "public/fonts")
CSS = os.path.join(ROOT, "public/css")
for d in (IMG, FONTS, CSS):
    os.makedirs(d, exist_ok=True)

# ---------------------------------------------------------------- fonts
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"}
url = "https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap"
css = urllib.request.urlopen(urllib.request.Request(url, headers=UA)).read().decode()

blocks = re.findall(r"/\* (\w+) \*/\s*@font-face \{(.*?)\}", css, re.S)
out = []
for subset, block in blocks:
    if subset not in ("arabic", "latin"):
        continue
    weight = re.search(r"font-weight: (\d+)", block).group(1)
    src = re.search(r"url\((https://[^)]+)\)", block).group(1)
    fname = f"tajawal-{weight}-{subset}.woff2"
    path = os.path.join(FONTS, fname)
    if not os.path.exists(path):
        data = urllib.request.urlopen(urllib.request.Request(src, headers=UA)).read()
        open(path, "wb").write(data)
    rng = re.search(r"unicode-range: ([^;]+);", block).group(1)
    out.append(
        "@font-face{font-family:'Tajawal';font-style:normal;font-weight:%s;font-display:swap;"
        "src:url('/fonts/%s') format('woff2');unicode-range:%s}" % (weight, fname, rng)
    )
open(os.path.join(CSS, "fonts.css"), "w").write("\n".join(out) + "\n")
print("fonts:", len(out), "faces")

# ---------------------------------------------------------------- svg helpers
def frame(inner, bg1="#f8f1e6", bg2="#efe2cf"):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1500" width="1200" height="1500" role="img">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{bg1}"/><stop offset="1" stop-color="{bg2}"/></linearGradient>
  <radialGradient id="glow" cx="50%" cy="42%" r="52%"><stop offset="0" stop-color="#fff8ec" stop-opacity=".95"/><stop offset="1" stop-color="#fff8ec" stop-opacity="0"/></radialGradient>
  <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="26"/></filter>
</defs>
<rect width="1200" height="1500" fill="url(#bg)"/>
<rect width="1200" height="1500" fill="url(#glow)"/>
{inner}
</svg>
'''

def shadow(cy=1315, rx=290, ry=38):
    return f'<ellipse cx="600" cy="{cy}" rx="{rx}" ry="{ry}" fill="#3b2b1c" opacity=".13" filter="url(#soft)"/>'

def coat(color, dark, light):
    body = "M445 348 Q468 322 522 316 L600 440 L678 316 Q732 322 755 348 L800 1242 Q600 1288 400 1242 Z"
    sl = "M445 348 L378 372 Q352 384 356 420 L374 908 Q377 932 404 932 L438 932 L474 404 Z"
    sr = "M755 348 L822 372 Q848 384 844 420 L826 908 Q823 932 796 932 L762 932 L726 404 Z"
    folds = ("M540 470 L520 1215" " M660 470 L680 1215")
    return f'''{shadow()}
<path d="{sl}" fill="{dark}"/>
<path d="{sr}" fill="{dark}"/>
<path d="{body}" fill="{color}"/>
<path d="{folds}" stroke="{light}" stroke-opacity=".22" stroke-width="6" fill="none"/>
<path d="M522 316 L600 440 L678 316" fill="none" stroke="{light}" stroke-opacity=".38" stroke-width="8"/>
<path d="M470 1000 L560 1000 M640 1000 L730 1000" stroke="{light}" stroke-opacity=".3" stroke-width="7"/>
<rect x="402" y="792" width="396" height="54" rx="10" fill="{dark}"/>
<rect x="556" y="800" width="88" height="38" rx="8" fill="{light}" opacity=".45"/>
<circle cx="600" cy="520" r="11" fill="{light}" opacity=".8"/>
<circle cx="600" cy="600" r="11" fill="{light}" opacity=".8"/>
<circle cx="600" cy="680" r="11" fill="{light}" opacity=".8"/>
<path d="M470 1010 L730 1010" stroke="{light}" stroke-opacity=".18" stroke-width="5"/>'''

def kaftan(color, dark, light):
    body = "M470 340 L432 1240 Q600 1285 768 1240 L730 340 L662 340 L600 420 L538 340 Z"
    sl = "M470 340 L336 382 Q308 392 312 430 L330 800 Q334 826 362 826 L404 826 L444 400 Z"
    sr = "M730 340 L864 382 Q892 392 888 430 L870 800 Q866 826 838 826 L796 826 L756 400 Z"
    emb = "".join(f'<circle cx="{520 + i * 26}" cy="{470 + (i % 2) * 12}" r="6" fill="#d9b978" opacity=".9"/>' for i in range(7))
    emb2 = "".join(f'<circle cx="{600}" cy="{560 + i * 34}" r="5" fill="#d9b978" opacity=".75"/>' for i in range(14))
    return f'''{shadow()}
<path d="{sl}" fill="{dark}"/>
<path d="{sr}" fill="{dark}"/>
<path d="{body}" fill="{color}"/>
{emb}
{emb2}
<path d="M538 340 L600 420 L662 340" fill="none" stroke="#d9b978" stroke-width="9" stroke-opacity=".9"/>
<path d="M470 340 L444 400" stroke="{light}" stroke-opacity=".2" stroke-width="6"/>
<path d="M730 340 L756 400" stroke="{light}" stroke-opacity=".2" stroke-width="6"/>'''

def cap(color, dark, light):
    crown = "M430 640 Q430 440 600 440 Q770 440 770 640 Z"
    brim = "M398 640 Q600 722 802 640 Q806 702 600 718 Q394 702 398 640 Z"
    return f'''{shadow(cy=800, rx=250, ry=32)}
<g transform="translate(600 660) scale(1.42) translate(-600 -660)">
<path d="{crown}" fill="{color}"/>
<path d="M600 440 L600 640" stroke="{light}" stroke-opacity=".25" stroke-width="6"/>
<path d="M500 470 Q486 560 492 640" stroke="{light}" stroke-opacity=".2" stroke-width="6" fill="none"/>
<path d="M700 470 Q714 560 708 640" stroke="{light}" stroke-opacity=".2" stroke-width="6" fill="none"/>
<path d="{brim}" fill="{dark}"/>
<circle cx="600" cy="446" r="14" fill="{dark}"/>
</g>'''

def cardigan(color, dark, light):
    body = "M430 330 L404 1240 Q600 1282 796 1240 L770 330 L672 330 L600 430 L528 330 Z"
    sl = "M430 330 L374 360 Q350 374 354 412 L376 940 Q379 966 406 966 L440 966 L470 400 Z"
    sr = "M770 330 L826 360 Q850 374 846 412 L824 940 Q821 966 794 966 L760 966 L730 400 Z"
    return f'''{shadow()}
<path d="{sl}" fill="{dark}"/>
<path d="{sr}" fill="{dark}"/>
<path d="{body}" fill="{color}"/>
<path d="M600 430 L600 1245" stroke="{dark}" stroke-opacity=".55" stroke-width="10"/>
<path d="M528 330 L600 430 L672 330" fill="none" stroke="{light}" stroke-opacity=".4" stroke-width="8"/>
<rect x="404" y="880" width="392" height="46" rx="10" fill="{dark}" opacity=".9"/>
<circle cx="600" cy="520" r="9" fill="{light}" opacity=".75"/>
<circle cx="600" cy="600" r="9" fill="{light}" opacity=".75"/>
<circle cx="600" cy="680" r="9" fill="{light}" opacity=".75"/>
<circle cx="600" cy="760" r="9" fill="{light}" opacity=".75"/>'''

def size_chart():
    rows = [("مقاس 1", "من 50 لـ 85 كجم"), ("مقاس 2", "من 86 لـ 120 كجم"), ("مقاس 3", "من 121 لـ 150 كجم"), ("مقاس 4", "من 151 كجم وأكثر")]
    y = 560
    body = ""
    for i, (a, b) in enumerate(rows):
        fill = "#ffffff" if i % 2 == 0 else "#f6ecdd"
        body += f'<rect x="220" y="{y}" width="760" height="120" rx="14" fill="{fill}" stroke="#e3d5c1"/>'
        body += f'<text x="930" y="{y + 76}" direction="rtl" text-anchor="end" font-family="Tajawal, system-ui, sans-serif" font-size="46" font-weight="700" fill="#2a241e">{a}</text>'
        body += f'<text x="270" y="{y + 76}" direction="rtl" text-anchor="start" font-family="Tajawal, system-ui, sans-serif" font-size="38" fill="#6d6154">{b}</text>'
        y += 140
    return f'''<rect width="1200" height="1500" fill="#f8f1e6"/>
<text x="600" y="330" text-anchor="middle" direction="rtl" font-family="Tajawal, system-ui, sans-serif" font-size="72" font-weight="800" fill="#2a241e">جدول المقاسات</text>
<text x="600" y="410" text-anchor="middle" direction="rtl" font-family="Tajawal, system-ui, sans-serif" font-size="36" fill="#8a7c6c">اختار مقاسك حسب الوزن</text>
{body}
<text x="600" y="1290" text-anchor="middle" direction="rtl" font-family="Tajawal, system-ui, sans-serif" font-size="32" fill="#8a7c6c">لو محتار بين مقاسين، خد الأكبر</text>
<text x="600" y="1360" text-anchor="middle" direction="rtl" font-family="Tajawal, system-ui, sans-serif" font-size="28" fill="#b3a492">صورة توضيحية</text>'''



def hero():
    coat_g = f'<g transform="translate(232 -96) scale(0.62)">{coat("#2b2926", "#211f1d", "#f3ead9")}</g>' 
    kaftan_g = f'<g transform="translate(-40 -30) scale(0.5)">{kaftan("#2b3752", "#222c42", "#cfe0f2")}</g>' 
    cap_g = f'<g transform="translate(722 470) scale(0.34)">{cap("#6f4c34", "#5a3c28", "#f0dcc4")}</g>' 
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1000" width="1200" height="1000" role="img">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="#f3e6d2"/><stop offset="1" stop-color="#e2ccae"/></linearGradient>
  <radialGradient id="glow" cx="50%" cy="38%" r="55%"><stop offset="0" stop-color="#fffaf0" stop-opacity=".9"/><stop offset="1" stop-color="#fffaf0" stop-opacity="0"/></radialGradient>
  <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="26"/></filter>
</defs>
<rect width="1200" height="1000" fill="url(#bg)"/>
<rect width="1200" height="1000" fill="url(#glow)"/>
<circle cx="600" cy="430" r="360" fill="#efdcc0" opacity=".75"/>
<path d="M0 760 Q300 700 600 740 T1200 720 L1200 1000 L0 1000 Z" fill="#e8d3b6" opacity=".8"/>
{kaftan_g}
{coat_g}
{cap_g}
</svg>'''

files = {
    "hero.svg": hero(),
    "balto-main.svg": frame(coat("#2b2926", "#211f1d", "#f3ead9")),
    "kardigan-main.svg": frame(cardigan("#c9b295", "#b09a7c", "#fff8ec")),
    "kaftan-main.svg": frame(kaftan("#2b3752", "#222c42", "#cfe0f2")),
    "cap-main.svg": frame(cap("#6f4c34", "#5a3c28", "#f0dcc4")),
    "size-chart.svg": size_chart(),
}
for name, svg in files.items():
    open(os.path.join(IMG, name), "w").write(svg)
print("images:", ", ".join(files))
