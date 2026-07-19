"""Generate the canonical 1minpro « Temps maîtrisé » brand kit."""

from math import cos, pi, sin
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
BRAND_DIR = ROOT / "public" / "brand"
DOCS_DIR = ROOT / "docs" / "brand"
APP_DIR = ROOT / "src" / "app"
FONT_DIR = (
    Path.home()
    / ".codex/plugins/cache/claude-cowork/anthropic-skills/1.0.0/skills"
    / "canvas-design/canvas-fonts"
)

INK = "#102A43"
GRAPHITE = "#183B56"
PAPER = "#FBFAF7"
CONCRETE = "#E8E4DC"
ACTION = "#0F6B78"
ACTION_BRIGHT = "#55C2C7"
SIGNAL = "#F47A2A"
LINE = "#CBD2D6"
MUTED = "#5C6B78"


def write(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content.strip() + "\n", encoding="utf-8")


def svg_stopwatch(size: int = 64, app_icon: bool = False) -> str:
    if app_icon:
        return f"""
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" data-brand-concept="stopwatch-one" role="img" aria-label="Chronomètre 1minpro">
  <rect width="128" height="128" rx="28" fill="{INK}"/>
  <path d="M55 15h18v12H55z" fill="{SIGNAL}"/><path d="m88 28 10 10" stroke="{SIGNAL}" stroke-width="8" stroke-linecap="round"/>
  <circle cx="64" cy="70" r="43" fill="{PAPER}"/>
  <circle cx="64" cy="70" r="35" fill="{INK}" stroke="{ACTION_BRIGHT}" stroke-width="3"/>
  <path d="M50 65 62 54v34" fill="none" stroke="{PAPER}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="m68 71 18-17" fill="none" stroke="{SIGNAL}" stroke-width="7" stroke-linecap="round"/>
  <circle cx="68" cy="71" r="4" fill="{SIGNAL}"/>
</svg>
"""
    return f"""
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" data-brand-concept="stopwatch-one" role="img" aria-label="Chronomètre 1minpro">
  <path d="M27 2h10v8H27z" fill="{SIGNAL}"/><path d="m45 10 6 6" stroke="{SIGNAL}" stroke-width="4" stroke-linecap="round"/>
  <circle cx="32" cy="36" r="25" fill="{INK}"/>
  <circle cx="32" cy="36" r="20" fill="none" stroke="{ACTION_BRIGHT}" stroke-width="2"/>
  <path d="M22 33 29 27v20" fill="none" stroke="{PAPER}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="m34 36 11-10" fill="none" stroke="{SIGNAL}" stroke-width="4" stroke-linecap="round"/>
  <circle cx="34" cy="36" r="2.5" fill="{SIGNAL}"/>
</svg>
"""


def wordmark_svg(color: str) -> str:
    return f"""
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 304 64" data-brand-concept="stopwatch-one" role="img" aria-label="1minpro">
  <path d="M27 2h10v8H27z" fill="{SIGNAL}"/><path d="m45 10 6 6" stroke="{SIGNAL}" stroke-width="4" stroke-linecap="round"/>
  <circle cx="32" cy="36" r="25" fill="{INK}"/><circle cx="32" cy="36" r="20" fill="none" stroke="{ACTION_BRIGHT}" stroke-width="2"/>
  <path d="M22 33 29 27v20" fill="none" stroke="{PAPER}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="m34 36 11-10" fill="none" stroke="{SIGNAL}" stroke-width="4" stroke-linecap="round"/><circle cx="34" cy="36" r="2.5" fill="{SIGNAL}"/>
  <g fill="none" stroke="{color}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M79 29v18M74 33l5-4"/>
    <path d="M96 47V29m0 7c4-9 13-9 13 1v10m0-11c4-9 13-9 13 1v10"/>
    <path d="M139 30v17M139 21h.01"/>
    <path d="M155 47V29m0 8c3-10 15-10 15 1v9"/>
    <path d="M188 58V29m0 5c8-9 19-4 19 6s-11 15-19 7"/>
    <path d="M222 47V29m0 8c2-6 6-9 12-8"/>
    <circle cx="260" cy="38" r="11"/>
  </g>
</svg>
"""


def font(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONT_DIR / name), size=size)


def draw_stopwatch(
    draw: ImageDraw.ImageDraw,
    center: tuple[int, int],
    radius: int,
    *,
    app_background: bool = False,
) -> None:
    cx, cy = center
    if app_background:
        pad = int(radius * 1.45)
        draw.rounded_rectangle((cx - pad, cy - pad, cx + pad, cy + pad), radius=int(radius * .65), fill=INK)
    draw.rounded_rectangle(
        (cx - radius * .22, cy - radius * 1.34, cx + radius * .22, cy - radius * 1.05),
        radius=max(2, radius // 12),
        fill=SIGNAL,
    )
    draw.line((cx + radius * .69, cy - radius * .91, cx + radius * .95, cy - radius * .66), fill=SIGNAL, width=max(4, radius // 8))
    draw.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=PAPER if app_background else INK)
    inner = radius * (.80 if not app_background else .82)
    inner_fill = INK
    draw.ellipse((cx - inner, cy - inner, cx + inner, cy + inner), fill=inner_fill, outline=ACTION_BRIGHT, width=max(2, radius // 18))
    for index in range(12):
        angle = index * pi / 6 - pi / 2
        outer = inner * .87
        inset = inner * (.73 if index % 3 == 0 else .78)
        draw.line(
            (cx + cos(angle) * inset, cy + sin(angle) * inset, cx + cos(angle) * outer, cy + sin(angle) * outer),
            fill=PAPER if index % 3 == 0 else "#638094",
            width=max(2, radius // 28),
        )
    number_font = font("BricolageGrotesque-Bold.ttf", int(radius * 1.08))
    draw.text((cx - radius * .47, cy - radius * .56), "1", font=number_font, fill=PAPER)
    draw.line((cx + radius * .08, cy, cx + radius * .55, cy - radius * .47), fill=SIGNAL, width=max(4, radius // 8))
    draw.ellipse((cx + radius * .01, cy - radius * .07, cx + radius * .15, cy + radius * .07), fill=SIGNAL)


def generate_rasters() -> None:
    for size in (64, 192, 512):
        image = Image.new("RGB", (size, size), INK)
        draw_stopwatch(ImageDraw.Draw(image), (size // 2, int(size * .55)), int(size * .31), app_background=False)
        image.save(BRAND_DIR / f"app-icon-{size}.png", optimize=True)

    icon = Image.new("RGB", (512, 512), INK)
    draw_stopwatch(ImageDraw.Draw(icon), (256, 278), 162, app_background=False)
    icon.save(APP_DIR / "icon.png", optimize=True)
    icon.resize((64, 64), Image.Resampling.LANCZOS).save(
        APP_DIR / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)]
    )

    social = Image.new("RGB", (1200, 630), CONCRETE)
    d = ImageDraw.Draw(social)
    d.rounded_rectangle((46, 42, 1154, 588), radius=36, fill=PAPER, outline=LINE, width=2)
    d.rounded_rectangle((72, 68, 450, 562), radius=28, fill=INK)
    draw_stopwatch(d, (261, 319), 120)
    d.text((506, 104), "1minpro", font=font("BricolageGrotesque-Bold.ttf", 76), fill=INK)
    d.text((508, 212), "UNE MINUTE.", font=font("DMMono-Regular.ttf", 23), fill=ACTION)
    d.text((508, 260), "Un devis", font=font("BricolageGrotesque-Bold.ttf", 62), fill=INK)
    d.text((508, 325), "sous contrôle.", font=font("BricolageGrotesque-Bold.ttf", 62), fill=INK)
    d.line((508, 426, 1035, 426), fill=SIGNAL, width=7)
    d.text((508, 462), "PHOTO  ·  PRIX  ·  VÉRIFICATION  ·  ENVOI", font=font("DMMono-Regular.ttf", 18), fill=MUTED)
    social.save(BRAND_DIR / "social-card.png", quality=95, optimize=True)


def generate_board() -> None:
    width, height = 1800, 1200
    image = Image.new("RGB", (width, height), CONCRETE)
    d = ImageDraw.Draw(image)
    for x in range(0, width, 60):
        d.line((x, 0, x, height), fill="#D9D8D3", width=1)
    for y in range(0, height, 60):
        d.line((0, y, width, y), fill="#D9D8D3", width=1)

    display = font("BricolageGrotesque-Bold.ttf", 68)
    body = font("InstrumentSans-Regular.ttf", 24)
    body_bold = font("InstrumentSans-Bold.ttf", 24)
    mono = font("DMMono-Regular.ttf", 17)

    d.rounded_rectangle((54, 50, 1746, 1150), radius=38, fill=PAPER, outline=LINE, width=2)
    d.text((106, 92), "1minpro", font=display, fill=INK)
    d.text((110, 174), "TEMPS MAÎTRISÉ / IDENTITÉ 2026", font=mono, fill=ACTION)
    d.text((110, 220), "Le temps court. Le contrôle reste.", font=body, fill=MUTED)

    # Signature field: a cropped precision instrument, not a generic icon presentation.
    d.rounded_rectangle((106, 292, 1018, 692), radius=30, fill=INK)
    draw_stopwatch(d, (324, 512), 142)
    d.text((522, 365), "UNE MINUTE.", font=mono, fill=ACTION_BRIGHT)
    d.text((522, 418), "Un devis", font=font("BricolageGrotesque-Bold.ttf", 57), fill=PAPER)
    d.text((522, 480), "sous contrôle.", font=font("BricolageGrotesque-Bold.ttf", 57), fill=PAPER)
    d.line((522, 578, 902, 578), fill=SIGNAL, width=7)
    for tick in range(7):
        x = 522 + tick * 63
        d.line((x, 568, x, 588), fill=SIGNAL, width=2)
    d.text((522, 616), "PHOTO · PRIX · VÉRIFICATION · ENVOI", font=font("DMMono-Regular.ttf", 14), fill="#A8C3D0")

    # App mark and construction geometry.
    d.rounded_rectangle((1052, 292, 1694, 692), radius=30, fill=ACTION)
    draw_stopwatch(d, (1372, 510), 118, app_background=True)
    d.text((1102, 632), "01 / CHRONOMÈTRE", font=mono, fill="#D8F3F4")
    d.text((1575, 626), "20 PX", font=mono, fill=PAPER)

    d.text((106, 752), "PALETTE CHANTIER", font=body_bold, fill=INK)
    swatches = [
        (INK, "NUIT", "#102A43"),
        (PAPER, "PAPIER", "#FBFAF7"),
        (CONCRETE, "BÉTON", "#E8E4DC"),
        (ACTION, "OUTIL", "#0F6B78"),
        (SIGNAL, "SÉCURITÉ", "#F47A2A"),
        (LINE, "ACIER", "#CBD2D6"),
    ]
    for index, (color, label, value) in enumerate(swatches):
        x = 106 + index * 185
        d.rounded_rectangle((x, 798, x + 158, 912), radius=18, fill=color, outline=LINE, width=2)
        label_color = PAPER if color in (INK, ACTION) else INK
        d.text((x + 14, 826), label, font=mono, fill=label_color)
        d.text((x + 14, 872), value, font=font("DMMono-Regular.ttf", 14), fill=label_color)

    d.text((1240, 752), "TYPOGRAPHIE", font=body_bold, fill=INK)
    d.text((1240, 804), "Rapide à lire.", font=font("BricolageGrotesque-Bold.ttf", 40), fill=INK)
    d.text((1240, 859), "Bricolage Grotesque", font=mono, fill=ACTION)
    d.text((1240, 896), "Inter / DM Mono", font=mono, fill=MUTED)

    d.line((106, 986, 1694, 986), fill=LINE, width=2)
    d.text((106, 1030), "LE DEVIS PREND DE L’AVANCE.", font=font("BricolageGrotesque-Bold.ttf", 39), fill=INK)
    d.rounded_rectangle((1438, 1015, 1694, 1078), radius=18, fill=SIGNAL)
    d.text((1481, 1031), "Lancer le chrono", font=body_bold, fill=INK)
    d.text((106, 1100), "60 REPÈRES · 8 PX · CONTRASTE NET · ORANGE RARE · AUCUN EFFET GRATUIT", font=mono, fill=MUTED)

    DOCS_DIR.mkdir(parents=True, exist_ok=True)
    image.save(DOCS_DIR / "1minpro-brand-board.png", quality=96, optimize=True)
    image.save(DOCS_DIR / "1minpro-brand-board.pdf", "PDF", resolution=150.0)


def main() -> None:
    BRAND_DIR.mkdir(parents=True, exist_ok=True)
    write(BRAND_DIR / "mark.svg", svg_stopwatch())
    write(BRAND_DIR / "mark-mono.svg", svg_stopwatch())
    write(BRAND_DIR / "wordmark-ink.svg", wordmark_svg(INK))
    write(BRAND_DIR / "wordmark-paper.svg", wordmark_svg(PAPER))
    write(BRAND_DIR / "app-icon.svg", svg_stopwatch(128, app_icon=True))
    generate_rasters()
    generate_board()
    print("Generated 1minpro Temps maitrise brand kit")


if __name__ == "__main__":
    main()
