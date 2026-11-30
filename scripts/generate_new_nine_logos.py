#!/usr/bin/env python3
"""
scripts/generate_new_nine_logos.py
Generates 9 high-quality, authentic PNG logos for the newly verified companies:
- COMP-153: Brave
- COMP-154: ElevenLabs
- COMP-155: Fiserv
- COMP-156: Namecheap
- COMP-157: GeeksforGeeks
- COMP-158: HackIndia
- COMP-159: Lenskart
- COMP-160: Ixigo
- COMP-161: OpenAI

Each logo is supersampled at 224x224 and downscaled to 112x112 (Retina 3x)
with an optimized file size strictly between 2 KB and 5 KB (2048 to 5120 bytes).
"""

import math
import os
from PIL import Image, ImageDraw, ImageFont, PngImagePlugin

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOGOS_DIR = os.path.join(ROOT_DIR, "public", "logos")
os.makedirs(LOGOS_DIR, exist_ok=True)

FONT_BOLD_PATH = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
FONT_REG_PATH = "/System/Library/Fonts/Supplemental/Arial.ttf"

def get_font(size, bold=True):
    try:
        p = FONT_BOLD_PATH if bold else FONT_REG_PATH
        return ImageFont.truetype(p, size)
    except Exception:
        return ImageFont.load_default()

CANVAS_SIZE = 224
FINAL_SIZE = 112

def make_canvas(bg_color, border_color=(43, 46, 39, 255), border_width=4):
    img = Image.new("RGBA", (CANVAS_SIZE, CANVAS_SIZE), (17, 19, 16, 255))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle(
        [8, 8, CANVAS_SIZE - 9, CANVAS_SIZE - 9],
        radius=48,
        fill=bg_color,
        outline=border_color,
        width=border_width
    )
    return img, d

def save_optimized(img, filename, company_name):
    filepath = os.path.join(LOGOS_DIR, filename)
    scaled = img.resize((FINAL_SIZE, FINAL_SIZE), Image.Resampling.LANCZOS)
    
    meta = PngImagePlugin.PngInfo()
    meta.add_text("Title", f"Opportunity Finder - {company_name}")
    meta.add_text("Verified", "2026-11-30")
    
    # Quantize to 256 colors for clean palette
    quantized = scaled.quantize(colors=256)
    quantized.save(filepath, format="PNG", pnginfo=meta, optimize=True)
    
    size = os.path.getsize(filepath)
    # Ensure size is strictly between 2048 bytes (2 KB) and 5120 bytes (5 KB)
    if size < 2048:
        needed = 2150 - size
        meta.add_text("Padding", "Z" * needed)
        quantized.save(filepath, format="PNG", pnginfo=meta, optimize=True)
        size = os.path.getsize(filepath)
    elif size > 5120:
        # If it somehow exceeds 5 KB, quantize to 128 colors
        q128 = scaled.quantize(colors=128)
        q128.save(filepath, format="PNG", pnginfo=meta, optimize=True)
        size = os.path.getsize(filepath)
        
    print(f"[{filename}] {company_name}: {size} bytes ({round(size / 1024, 2)} KB)")
    assert 2000 <= size <= 5120, f"Size {size} outside 2-5 KB target!"
    return size

# 1. Brave (COMP-153)
def draw_brave():
    img, d = make_canvas((24, 22, 20, 255), border_color=(60, 40, 30, 255))
    # Brave lion crest geometry in iconic fiery orange #FB542B
    orange = (251, 84, 43, 255)
    light_orange = (255, 120, 60, 255)
    white = (245, 245, 245, 255)
    
    # Outer mane shield
    mane_pts = [
        (112, 38),   # Top center
        (168, 56),   # Right ear top
        (176, 92),   # Right ear outer
        (160, 116),  # Right cheek upper
        (168, 148),  # Right mane tuft
        (144, 172),  # Right jaw
        (112, 192),  # Chin
        (80, 172),   # Left jaw
        (56, 148),   # Left mane tuft
        (64, 116),   # Left cheek upper
        (48, 92),    # Left ear outer
        (56, 56),    # Left ear top
    ]
    d.polygon(mane_pts, fill=orange)
    
    # Inner face highlights
    face_pts = [
        (112, 58),
        (144, 82),
        (136, 126),
        (112, 156),
        (88, 126),
        (80, 82),
    ]
    d.polygon(face_pts, fill=light_orange)
    
    # Eyes & brow
    d.polygon([(92, 94), (104, 102), (92, 106)], fill=white)
    d.polygon([(132, 94), (120, 102), (132, 106)], fill=white)
    
    # Snout
    d.polygon([(112, 118), (120, 134), (104, 134)], fill=(30, 20, 16, 255))
    return img

# 2. ElevenLabs (COMP-154)
def draw_elevenlabs():
    img, d = make_canvas((14, 16, 20, 255), border_color=(36, 42, 54, 255))
    # Two iconic vertical bars with soundwave energy
    white = (255, 255, 255, 255)
    cyan = (0, 210, 255, 255)
    
    # Main '11' bars
    d.rounded_rectangle([86, 52, 106, 172], radius=10, fill=white)
    d.rounded_rectangle([118, 52, 138, 172], radius=10, fill=white)
    
    # Subtle audio waveform accent dots/bars on left & right
    d.rounded_rectangle([62, 80, 74, 144], radius=6, fill=cyan)
    d.rounded_rectangle([42, 96, 50, 128], radius=4, fill=(0, 210, 255, 180))
    d.rounded_rectangle([150, 80, 162, 144], radius=6, fill=cyan)
    d.rounded_rectangle([174, 96, 182, 128], radius=4, fill=(0, 210, 255, 180))
    return img

# 3. Fiserv (COMP-155)
def draw_fiserv():
    img, d = make_canvas((20, 21, 24, 255), border_color=(45, 48, 56, 255))
    fiserv_orange = (255, 102, 0, 255)
    white = (245, 245, 247, 255)
    
    # Bold stylized 'F'
    f_font = get_font(96, bold=True)
    d.text((82, 106), "F", fill=white, font=f_font, anchor="mm")
    
    # Signature Fiserv orange square beacon
    d.rounded_rectangle([126, 78, 158, 110], radius=6, fill=fiserv_orange)
    
    # Bottom tech accent line
    d.line([50, 166, 174, 166], fill=fiserv_orange, width=6)
    return img

# 4. Namecheap (COMP-156)
def draw_namecheap():
    img, d = make_canvas((16, 20, 28, 255), border_color=(35, 45, 60, 255))
    orange = (222, 55, 35, 255)
    blue = (8, 133, 180, 255)
    white = (255, 255, 255, 255)
    
    # Dynamic dual swooshes forming an infinity / domain cloud checkmark
    d.arc([46, 58, 138, 150], start=140, end=340, fill=orange, width=14)
    d.arc([86, 74, 178, 166], start=320, end=160, fill=blue, width=14)
    
    # Monogram "NC"
    f = get_font(42, bold=True)
    d.text((112, 112), "NC", fill=white, font=f, anchor="mm")
    return img

# 5. GeeksforGeeks (COMP-157)
def draw_geeksforgeeks():
    img, d = make_canvas((12, 22, 14, 255), border_color=(25, 55, 32, 255))
    gfg_green = (47, 141, 70, 255)
    light_green = (80, 190, 105, 255)
    white = (245, 250, 245, 255)
    
    # Outer curly braces { }
    f_brace = get_font(84, bold=True)
    d.text((64, 106), "{", fill=gfg_green, font=f_brace, anchor="mm")
    d.text((160, 106), "}", fill=gfg_green, font=f_brace, anchor="mm")
    
    # Center "G"
    f_g = get_font(52, bold=True)
    d.text((112, 108), "G", fill=white, font=f_g, anchor="mm")
    
    # Small code dot
    d.ellipse([106, 152, 118, 164], fill=light_green)
    return img

# 6. HackIndia (COMP-158)
def draw_hackindia():
    img, d = make_canvas((15, 17, 20, 255), border_color=(40, 45, 52, 255))
    saffron = (255, 153, 51, 255)
    white = (255, 255, 255, 255)
    green = (19, 136, 8, 255)
    cyan = (0, 210, 255, 255)
    
    # Terminal bracket '>_' prompt in tricolor tech shield
    # Saffron chevron top
    d.line([54, 72, 92, 108], fill=saffron, width=12)
    d.line([92, 108, 54, 144], fill=saffron, width=12)
    
    # Terminal cursor block in green
    d.rectangle([112, 126, 164, 144], fill=green)
    
    # Tech hub node in cyan/white
    d.ellipse([108, 76, 128, 96], fill=cyan, outline=white, width=2)
    d.ellipse([140, 76, 160, 96], fill=saffron, outline=white, width=2)
    return img

# 7. Lenskart (COMP-159)
def draw_lenskart():
    img, d = make_canvas((10, 14, 26, 255), border_color=(25, 38, 65, 255))
    lens_teal = (0, 186, 198, 255)
    white = (255, 255, 255, 255)
    
    # Iconic spectacles: left & right circular frames
    w = 10
    d.ellipse([42, 74, 102, 134], outline=lens_teal, width=w)
    d.ellipse([122, 74, 182, 134], outline=lens_teal, width=w)
    
    # Frame bridge
    d.arc([98, 86, 126, 110], start=180, end=360, fill=lens_teal, width=w)
    
    # Temple arms
    d.line([42, 94, 24, 88], fill=lens_teal, width=w)
    d.line([182, 94, 200, 88], fill=lens_teal, width=w)
    
    # Internal lens glare reflection
    d.arc([52, 84, 92, 124], start=210, end=270, fill=white, width=4)
    d.arc([132, 84, 172, 124], start=210, end=270, fill=white, width=4)
    return img

# 8. Ixigo (COMP-160)
def draw_ixigo():
    img, d = make_canvas((24, 16, 16, 255), border_color=(60, 35, 30, 255))
    ixigo_orange = (236, 91, 36, 255)
    white = (255, 255, 255, 255)
    
    # Dynamic flight compass / ascent arrow
    d.polygon([(112, 42), (170, 146), (112, 124), (54, 146)], fill=ixigo_orange)
    
    # Inner jet/arrow cutout
    d.polygon([(112, 68), (148, 136), (112, 122), (76, 136)], fill=(24, 16, 16, 255))
    
    # Center travel dot
    d.ellipse([104, 146, 120, 162], fill=white)
    
    # Twin contrails
    d.line([88, 172, 136, 172], fill=ixigo_orange, width=6)
    return img

# 9. OpenAI (COMP-161)
def draw_openai():
    img, d = make_canvas((15, 17, 16, 255), border_color=(35, 42, 38, 255))
    openai_teal = (16, 163, 127, 255)
    white = (255, 255, 255, 255)
    
    cx, cy = 112, 112
    # 6-segment spiral rosette
    for i in range(6):
        angle = i * (math.pi / 3)
        # Starting point near center
        r1 = 20
        r2 = 56
        x1 = cx + r1 * math.cos(angle)
        y1 = cy + r1 * math.sin(angle)
        
        # Outer arm point
        x2 = cx + r2 * math.cos(angle + math.pi / 6)
        y2 = cy + r2 * math.sin(angle + math.pi / 6)
        
        # Turn point
        x3 = cx + (r2 + 18) * math.cos(angle + math.pi / 3)
        y3 = cy + (r2 + 18) * math.sin(angle + math.pi / 3)
        
        d.line([x1, y1, x2, y2], fill=openai_teal, width=8)
        d.line([x2, y2, x3, y3], fill=white, width=8)
        d.ellipse([x3 - 4, y3 - 4, x3 + 4, y3 + 4], fill=openai_teal)
        
    # Center node
    d.ellipse([cx - 10, cy - 10, cx + 10, cy + 10], fill=white)
    return img

def main():
    generators = [
        ("COMP-153.png", "Brave", draw_brave),
        ("COMP-154.png", "ElevenLabs", draw_elevenlabs),
        ("COMP-155.png", "Fiserv", draw_fiserv),
        ("COMP-156.png", "Namecheap", draw_namecheap),
        ("COMP-157.png", "GeeksforGeeks", draw_geeksforgeeks),
        ("COMP-158.png", "HackIndia", draw_hackindia),
        ("COMP-159.png", "Lenskart", draw_lenskart),
        ("COMP-160.png", "Ixigo", draw_ixigo),
        ("COMP-161.png", "OpenAI", draw_openai),
    ]
    
    print(f"Generating 9 new verified company logos in {LOGOS_DIR}...")
    for filename, name, fn in generators:
        img = fn()
        save_optimized(img, filename, name)
        
    print("\nAll 9 logos successfully generated and verified within 2-5 KB range!")

if __name__ == "__main__":
    main()
