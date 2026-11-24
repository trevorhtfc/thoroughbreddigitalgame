from kit import *

def caption_block(img, kicker, title, y, t, dark=True, align="c", x=None, title_size=92, sub=None, kicker_col=None, title_col=None):
    """Kicker (spaced capitals) over a serif title, fading and rising in over the first 0.45 s (t in seconds)."""
    a = ease_out(t / 0.45); dy = int((1 - a) * 24)
    lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    kc = kicker_col or (GOLD_LT if dark else GOLD); tc = title_col or (ON_DARK if dark else INK)
    cx = W // 2 if x is None else x
    if kicker:
        tracked(d, (cx, y + dy), kicker, font("sans6", 32), kc + (255,), 0.28, align)
    if title:
        ft = font("serif", title_size)
        lines = wrap(d, title, ft, W - 140)
        for k, ln in enumerate(lines):
            tracked(d, (cx, y + 52 + dy + k * int(title_size * 1.08)), ln, ft, tc + (255,), 0.0, align)
        yy = y + 52 + len(lines) * int(title_size * 1.08)
    else:
        yy = y + 52
    if sub:
        fs = font("italic", 46)
        for k, ln in enumerate(wrap(d, sub, fs, W - 160)):
            tracked(d, (cx, yy + 14 + dy + k * 56), ln, fs, (kc if dark else MUTED) + (255,), 0.0, align)
    lay.putalpha(lay.split()[3].point(lambda v: int(v * a)))
    img.paste(lay, (0, 0), lay)

def bg_dark():
    return paper(base=BAND_XDK, amount=0.10, seed=1)

def phone(ui, kicker, title, t, sub=None, scale=0.70, y0=500, bg=None):
    """The game's own screen as a phone, on the game's dark green, with a caption above."""
    img = bg.copy() if bg is not None else bg_dark()
    w, h = int(W * scale), int(H * scale); x0 = (W - w) // 2
    s = shadow_layer(img.size, (x0, y0, x0 + w, y0 + h), 46, blur=34, opacity=150)
    img.paste(Image.new("RGB", img.size, (6, 12, 10)), (0, 0), s)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([x0 - 10, y0 - 10, x0 + w + 10, y0 + h + 10], 56, fill=(14, 22, 19), outline=GOLD, width=3)
    scr = ui.resize((w, h), Image.LANCZOS)
    img.paste(scr, (x0, y0), rounded_mask((w, h), 44))
    caption_block(img, kicker, title, 150, t, dark=True, sub=sub)
    return img

def plate(src, kicker, title, t, sub=None, top=None):
    """A storybook clip as a plate on the board's paper, captioned like a page."""
    img = paper(seed=2)
    pw = 980; ph = int(src.height * pw / src.width); x0 = (W - pw) // 2; y0 = 690
    s = shadow_layer(img.size, (x0, y0, x0 + pw, y0 + ph), 8, blur=26, opacity=90, offset=(0, 14))
    img.paste(Image.new("RGB", img.size, (60, 46, 30)), (0, 0), s)
    d = ImageDraw.Draw(img)
    d.rectangle([x0 - 22, y0 - 22, x0 + pw + 22, y0 + ph + 22], fill=PANEL, outline=GOLD, width=3)
    d.rectangle([x0 - 10, y0 - 10, x0 + pw + 10, y0 + ph + 10], outline=LINE, width=2)
    img.paste(src.resize((pw, ph), Image.LANCZOS), (x0, y0))
    caption_block(img, kicker, title, 380, t, dark=False, title_size=96)
    if sub:
        a = ease_out((t - 0.35) / 0.5); lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); dd = ImageDraw.Draw(lay)
        fs = font("italic", 50)
        for k, ln in enumerate(wrap(dd, sub, fs, W - 180)):
            tracked(dd, (W // 2, y0 + ph + 70 + k * 62), ln, fs, PEN + (255,), 0.0, "c")
        lay.putalpha(lay.split()[3].point(lambda v: int(v * a))); img.paste(lay, (0, 0), lay)
    return img

def grad_overlay(img, top=0.0, bottom=0.55):
    """Darken the top and bottom of a full-bleed shot so captions read."""
    g = Image.new("L", (1, H))
    for y in range(H):
        v = 0
        if y > H * 0.58: v = int(255 * bottom * ease((y - H * 0.58) / (H * 0.42)))
        if y < H * 0.22 and top: v = max(v, int(255 * top * ease(1 - y / (H * 0.22))))
        g.putpixel((0, y), v)
    g = g.resize((W, H))
    img.paste(Image.new("RGB", (W, H), (8, 16, 12)), (0, 0), g)

def full(frame, kicker=None, title=None, t=0.0, y=1500, size=104, top_shade=0.0, shade=0.55):
    img = frame.copy()
    if kicker or title or top_shade: grad_overlay(img, top_shade, shade if (kicker or title) else 0)
    if kicker or title:
        a = ease_out(t / 0.45)
        if kicker: text_shadowed(img, (W // 2, y + int((1 - a) * 20)), kicker, font("sans6", 34), GOLD_LT, 0.28, "c", alpha=a)
        if title: text_shadowed(img, (W // 2, y + 56 + int((1 - a) * 20)), title, font("italic", size), (255, 252, 244), 0.0, "c", alpha=a)
    return img
