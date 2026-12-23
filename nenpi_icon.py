"""燃費記録ツールのアイコン（ホーム画面用）を作る: ../../.venv/bin/python nenpi_icon.py"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).parent / "nenpi_icons"
OUT.mkdir(exist_ok=True)


def icon(size, rounded=True):
    S = 1024
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    bg = (31, 111, 235)
    if rounded:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=220, fill=bg)
    else:
        d.rectangle([0, 0, S, S], fill=bg)
    w = (255, 255, 255)
    # 給油機の本体
    d.rounded_rectangle([300, 230, 620, 800], radius=40, fill=w)
    d.rectangle([250, 780, 670, 840], fill=w)
    # 表示窓
    d.rounded_rectangle([350, 290, 570, 440], radius=20, fill=bg)
    # ホース
    d.line([(620, 330), (700, 330), (760, 400), (760, 640)], fill=w, width=44, joint="curve")
    d.ellipse([738, 618, 782, 662], fill=w)
    d.line([(760, 640), (760, 690), (700, 690), (700, 560)], fill=w, width=40, joint="curve")
    # しずく
    d.polygon([(460, 520), (410, 610), (510, 610)], fill=bg)
    d.ellipse([408, 580, 512, 684], fill=bg)
    return im.resize((size, size), Image.LANCZOS)


icon(192).save(OUT / "icon-192.png")
icon(512).save(OUT / "icon-512.png")
icon(512, rounded=False).save(OUT / "icon-maskable-512.png")
icon(180, rounded=False).convert("RGB").save(OUT / "apple-touch-icon.png")
print(sorted(p.name for p in OUT.iterdir()))
