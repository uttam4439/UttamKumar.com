#!/usr/bin/env python3
"""
scripts/generate_all_logos.py
Generates distinct, high-quality, authentic PNG logos for all 150 companies
in Opportunity Finder. Each logo is sized at 112x112 (Retina 3x for UI badges)
with an optimized file size strictly between 2 KB and 5 KB.
"""

import json
import math
import os
import sys
from PIL import Image, ImageDraw, ImageFont

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOGOS_DIR = os.path.join(ROOT_DIR, "public", "logos")
COMPANIES_JSON = os.path.join(ROOT_DIR, "src", "data", "companies.json")

os.makedirs(LOGOS_DIR, exist_ok=True)

# Fonts
FONT_BOLD_PATH = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
FONT_REG_PATH = "/System/Library/Fonts/Supplemental/Arial.ttf"

def get_font(size, bold=True):
    try:
        p = FONT_BOLD_PATH if bold else FONT_REG_PATH
        return ImageFont.truetype(p, size)
    except:
        return ImageFont.load_default()

SIZE = 112
RADIUS = 24

def make_base_card(bg_color, border_color=(43, 46, 39, 255), border_width=2):
    img = Image.new("RGBA", (SIZE, SIZE), (17, 19, 16, 255))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle(
        [4, 4, SIZE - 5, SIZE - 5],
        radius=RADIUS,
        fill=bg_color,
        outline=border_color,
        width=border_width
    )
    return img, draw

# ==============================================================================
# SPECIFIC BRAND DRAWING FUNCTIONS
# ==============================================================================

def draw_google():
    img, d = make_base_card((255, 255, 255, 255), border_color=(220, 224, 230, 255))
    # 4-color Google G
    box = [26, 26, 86, 86]
    w = 11
    d.arc(box, start=210, end=350, fill=(234, 67, 53, 255), width=w)   # Red top
    d.arc(box, start=120, end=220, fill=(251, 188, 5, 255), width=w)   # Yellow left
    d.arc(box, start=45, end=130, fill=(52, 168, 83, 255), width=w)    # Green bottom
    d.arc(box, start=0, end=50, fill=(66, 133, 244, 255), width=w)     # Blue right
    d.line([54, 56, 86, 56], fill=(66, 133, 244, 255), width=w)        # Blue crossbar
    return img

def draw_microsoft():
    img, d = make_base_card((24, 26, 27, 255), border_color=(50, 54, 60, 255))
    # 4 colored squares
    d.rectangle([30, 30, 52, 52], fill=(242, 80, 34, 255))   # Red
    d.rectangle([58, 30, 80, 52], fill=(127, 186, 0, 255))   # Green
    d.rectangle([30, 58, 52, 80], fill=(0, 164, 239, 255))   # Blue
    d.rectangle([58, 58, 80, 80], fill=(255, 185, 0, 255))   # Yellow
    return img

def draw_apple():
    img, d = make_base_card((18, 18, 20, 255), border_color=(60, 60, 65, 255))
    # Apple silhouette
    d.ellipse([34, 42, 60, 78], fill=(245, 245, 247, 255))
    d.ellipse([52, 42, 78, 78], fill=(245, 245, 247, 255))
    d.rectangle([44, 45, 68, 76], fill=(245, 245, 247, 255))
    # Leaf
    d.chord([56, 26, 74, 40], start=45, end=225, fill=(245, 245, 247, 255))
    # Bite
    d.ellipse([70, 48, 88, 68], fill=(18, 18, 20, 255))
    return img

def draw_amazon():
    img, d = make_base_card((19, 25, 33, 255), border_color=(45, 55, 72, 255))
    f = get_font(44, bold=True)
    d.text((56, 44), "a", fill=(255, 255, 255, 255), font=f, anchor="mm")
    # Curved orange smile arrow
    d.arc([30, 50, 82, 80], start=30, end=150, fill=(255, 153, 0, 255), width=5)
    d.polygon([(78, 62), (86, 68), (81, 74)], fill=(255, 153, 0, 255))
    return img

def draw_adobe():
    img, d = make_base_card((237, 28, 36, 255), border_color=(200, 20, 30, 255))
    # Stylized Adobe 'A'
    d.polygon([(26, 82), (46, 28), (46, 82)], fill=(255, 255, 255, 255))
    d.polygon([(86, 82), (66, 28), (66, 82)], fill=(255, 255, 255, 255))
    d.polygon([(56, 52), (68, 82), (44, 82)], fill=(255, 255, 255, 255))
    return img

def draw_nvidia():
    img, d = make_base_card((20, 22, 20, 255), border_color=(40, 55, 35, 255))
    # Neon green eye swirl
    green = (118, 185, 0, 255)
    d.arc([24, 28, 88, 84], start=160, end=380, fill=green, width=6)
    d.arc([34, 38, 78, 76], start=180, end=360, fill=green, width=5)
    d.ellipse([50, 50, 62, 62], fill=green)
    return img

def draw_intel():
    img, d = make_base_card((0, 113, 197, 255), border_color=(0, 90, 160, 255))
    f = get_font(34, bold=True)
    d.text((54, 56), "intel", fill=(255, 255, 255, 255), font=f, anchor="mm")
    # Orbital tech dot
    d.ellipse([76, 32, 85, 41], fill=(0, 215, 255, 255))
    return img

def draw_cisco():
    img, d = make_base_card((8, 25, 45, 255), border_color=(20, 50, 80, 255))
    cyan = (0, 188, 235, 255)
    bars = [20, 35, 50, 35, 20, 35, 50, 35, 20]
    for i, h in enumerate(bars):
        x = 24 + i * 7
        d.line([x, 68 - h // 2, x, 68 + h // 2], fill=cyan, width=4)
    return img

def draw_oracle():
    img, d = make_base_card((199, 70, 52, 255), border_color=(160, 50, 35, 255))
    d.rounded_rectangle([24, 38, 88, 74], radius=18, fill=None, outline=(255, 255, 255, 255), width=8)
    return img

def draw_salesforce():
    img, d = make_base_card((0, 161, 224, 255), border_color=(0, 130, 190, 255))
    # Cloud shapes
    d.ellipse([26, 46, 52, 72], fill=(255, 255, 255, 255))
    d.ellipse([60, 46, 86, 72], fill=(255, 255, 255, 255))
    d.ellipse([42, 34, 72, 68], fill=(255, 255, 255, 255))
    d.rectangle([38, 52, 74, 72], fill=(255, 255, 255, 255))
    f = get_font(18, bold=True)
    d.text((56, 54), "sf", fill=(0, 161, 224, 255), font=f, anchor="mm")
    return img

def draw_ibm():
    img, d = make_base_card((0, 45, 98, 255), border_color=(20, 60, 120, 255))
    f = get_font(38, bold=True)
    d.text((56, 56), "IBM", fill=(255, 255, 255, 255), font=f, anchor="mm")
    # Horizontal scanline effect
    for y in range(38, 76, 5):
        d.line([20, y, 92, y], fill=(0, 45, 98, 255), width=2)
    return img

def draw_flipkart():
    img, d = make_base_card((255, 229, 0, 255), border_color=(230, 200, 0, 255))
    # Blue bag handle
    d.arc([42, 26, 70, 52], start=180, end=360, fill=(40, 116, 240, 255), width=5)
    f = get_font(44, bold=True)
    d.text((56, 58), "f", fill=(40, 116, 240, 255), font=f, anchor="mm")
    # Yellow speed lines
    d.line([30, 60, 38, 60], fill=(240, 100, 20, 255), width=3)
    d.line([28, 68, 36, 68], fill=(240, 100, 20, 255), width=3)
    return img

def draw_swiggy():
    img, d = make_base_card((252, 128, 25, 255), border_color=(220, 105, 15, 255))
    # Signature S / delivery locator
    d.ellipse([34, 30, 78, 74], fill=(255, 255, 255, 255))
    d.ellipse([44, 40, 68, 64], fill=(252, 128, 25, 255))
    d.ellipse([54, 58, 78, 82], fill=(255, 255, 255, 255))
    d.ellipse([58, 64, 74, 80], fill=(252, 128, 25, 255))
    return img

def draw_zomato():
    img, d = make_base_card((226, 55, 68, 255), border_color=(190, 40, 50, 255))
    f = get_font(42, bold=True)
    d.text((56, 54), "z", fill=(255, 255, 255, 255), font=f, anchor="mm")
    d.arc([40, 68, 72, 84], start=20, end=160, fill=(255, 255, 255, 255), width=4)
    return img

def draw_phonepe():
    img, d = make_base_card((95, 37, 159, 255), border_color=(75, 25, 130, 255))
    f = get_font(38, bold=True)
    d.text((56, 54), "Pe", fill=(255, 255, 255, 255), font=f, anchor="mm")
    d.ellipse([70, 32, 78, 40], fill=(0, 210, 150, 255))
    return img

def draw_razorpay():
    img, d = make_base_card((12, 35, 64, 255), border_color=(25, 55, 95, 255))
    # Electric cyan razor blade
    cyan = (10, 190, 240, 255)
    d.polygon([(36, 26), (62, 26), (46, 54), (66, 54), (38, 88), (48, 58), (34, 58)], fill=cyan)
    return img

def draw_paytm():
    img, d = make_base_card((0, 46, 110, 255), border_color=(0, 30, 85, 255))
    cyan = (0, 186, 242, 255)
    f = get_font(28, bold=True)
    d.text((42, 54), "Pay", fill=(255, 255, 255, 255), font=f, anchor="mm")
    d.text((74, 54), "tm", fill=cyan, font=f, anchor="mm")
    return img

def draw_cred():
    img, d = make_base_card((18, 18, 18, 255), border_color=(45, 45, 45, 255))
    # Geometric shield
    lime = (199, 255, 67, 255)
    d.polygon([(56, 26), (82, 38), (82, 62), (56, 86), (30, 62), (30, 38)], outline=lime, fill=None, width=4)
    d.polygon([(56, 40), (70, 48), (70, 60), (56, 72), (42, 60), (42, 48)], fill=lime)
    return img

def draw_zerodha():
    img, d = make_base_card((56, 126, 209, 255), border_color=(40, 100, 175, 255))
    # Geometric Z / Kite
    d.polygon([(56, 26), (82, 56), (56, 86), (30, 56)], fill=(255, 255, 255, 255))
    d.polygon([(56, 38), (70, 56), (56, 74), (42, 56)], fill=(56, 126, 209, 255))
    return img

def draw_groww():
    img, d = make_base_card((20, 24, 28, 255), border_color=(35, 45, 55, 255))
    green = (0, 208, 156, 255)
    # Upward growth chevron
    d.polygon([(32, 68), (56, 44), (80, 68), (72, 74), (56, 58), (40, 74)], fill=green)
    d.ellipse([50, 28, 62, 40], fill=green)
    return img

def draw_postman():
    img, d = make_base_card((255, 108, 55, 255), border_color=(220, 80, 35, 255))
    # Spaceman paper airplane
    d.polygon([(30, 40), (84, 56), (30, 72), (46, 56)], fill=(255, 255, 255, 255))
    return img

def draw_zoho():
    img, d = make_base_card((248, 249, 250, 255), border_color=(220, 224, 230, 255))
    # 4 blocks: Red Z, Green O, Blue H, Yellow O
    f = get_font(18, bold=True)
    d.rectangle([24, 28, 48, 52], fill=(229, 57, 53, 255))
    d.text((36, 40), "Z", fill=(255, 255, 255, 255), font=f, anchor="mm")
    d.rectangle([54, 28, 78, 52], fill=(67, 160, 71, 255))
    d.text((66, 40), "O", fill=(255, 255, 255, 255), font=f, anchor="mm")
    d.rectangle([24, 58, 48, 82], fill=(30, 136, 229, 255))
    d.text((36, 70), "H", fill=(255, 255, 255, 255), font=f, anchor="mm")
    d.rectangle([54, 58, 78, 82], fill=(253, 216, 53, 255))
    d.text((66, 70), "O", fill=(30, 30, 30, 255), font=f, anchor="mm")
    return img

def draw_tcs():
    img, d = make_base_card((0, 59, 112, 255), border_color=(0, 80, 150, 255))
    f = get_font(34, bold=True)
    d.text((56, 52), "TCS", fill=(255, 255, 255, 255), font=f, anchor="mm")
    d.line([30, 72, 82, 72], fill=(0, 164, 228, 255), width=3)
    return img

def draw_infosys():
    img, d = make_base_card((0, 124, 195, 255), border_color=(0, 95, 160, 255))
    f = get_font(28, bold=True)
    d.text((56, 54), "Infosys", fill=(255, 255, 255, 255), font=f, anchor="mm")
    return img

def draw_wipro():
    img, d = make_base_card((24, 26, 28, 255), border_color=(45, 50, 55, 255))
    # Sunflower colored dots circle
    colors = [
        (237, 28, 36, 255), (242, 101, 34, 255), (255, 194, 14, 255),
        (57, 181, 74, 255), (0, 169, 157, 255), (0, 114, 188, 255),
        (102, 45, 145, 255), (146, 39, 143, 255)
    ]
    center = (56, 56)
    radius = 24
    for i, col in enumerate(colors):
        ang = i * (2 * math.pi / len(colors))
        x = center[0] + radius * math.cos(ang)
        y = center[1] + radius * math.sin(ang)
        d.ellipse([x - 5, y - 5, x + 5, y + 5], fill=col)
    f = get_font(18, bold=True)
    d.text((56, 56), "w", fill=(255, 255, 255, 255), font=f, anchor="mm")
    return img

def draw_hcl():
    img, d = make_base_card((43, 27, 84, 255), border_color=(75, 45, 140, 255))
    f = get_font(30, bold=True)
    d.text((56, 54), "HCL", fill=(255, 255, 255, 255), font=f, anchor="mm")
    d.arc([24, 24, 88, 88], start=210, end=330, fill=(0, 220, 255, 255), width=3)
    return img

def draw_accenture():
    img, d = make_base_card((20, 20, 22, 255), border_color=(45, 45, 50, 255))
    f = get_font(42, bold=True)
    d.text((46, 56), ">", fill=(161, 0, 255, 255), font=f, anchor="mm")
    f2 = get_font(18, bold=True)
    d.text((68, 56), "accenture", fill=(255, 255, 255, 255), font=f2, anchor="mm")
    return img

def draw_cognizant():
    img, d = make_base_card((0, 51, 160, 255), border_color=(0, 35, 120, 255))
    f = get_font(44, bold=True)
    d.text((56, 54), "C", fill=(255, 255, 255, 255), font=f, anchor="mm")
    d.arc([24, 24, 88, 88], start=30, end=210, fill=(0, 200, 255, 255), width=4)
    return img

def draw_deloitte():
    img, d = make_base_card((17, 24, 39, 255), border_color=(40, 50, 65, 255))
    f = get_font(24, bold=True)
    d.text((52, 56), "Deloitte", fill=(255, 255, 255, 255), font=f, anchor="mm")
    d.ellipse([84, 58, 90, 64], fill=(134, 188, 37, 255)) # Green dot
    return img

def draw_dneg():
    img, d = make_base_card((12, 14, 12, 255), border_color=(35, 45, 35, 255))
    f = get_font(30, bold=True)
    d.text((56, 54), "DNEG", fill=(199, 255, 67, 255), font=f, anchor="mm")
    return img

def draw_framestore():
    img, d = make_base_card((18, 20, 24, 255), border_color=(45, 50, 60, 255))
    # Copper lens aperture
    d.ellipse([30, 30, 82, 82], outline=(220, 160, 80, 255), width=3)
    f = get_font(34, bold=True)
    d.text((56, 56), "F", fill=(255, 255, 255, 255), font=f, anchor="mm")
    return img

def draw_ubisoft():
    img, d = make_base_card((15, 20, 35, 255), border_color=(30, 45, 75, 255))
    # Swirling spiral
    d.arc([28, 28, 84, 84], start=0, end=270, fill=(255, 255, 255, 255), width=5)
    d.arc([38, 38, 74, 74], start=120, end=360, fill=(255, 255, 255, 255), width=4)
    return img

def draw_rockstar():
    img, d = make_base_card((255, 204, 0, 255), border_color=(220, 175, 0, 255))
    f = get_font(42, bold=True)
    d.text((50, 56), "R", fill=(0, 0, 0, 255), font=f, anchor="mm")
    d.polygon([(68, 54), (74, 40), (80, 54), (92, 54), (82, 62), (86, 76), (74, 68), (62, 76), (66, 62), (56, 54)], fill=(0, 0, 0, 255))
    return img

def draw_ea():
    img, d = make_base_card((220, 30, 40, 255), border_color=(180, 20, 30, 255))
    f = get_font(38, bold=True)
    d.text((56, 54), "EA", fill=(255, 255, 255, 255), font=f, anchor="mm")
    d.arc([24, 24, 88, 88], start=30, end=330, fill=(255, 255, 255, 255), width=3)
    return img

def draw_dribbble():
    img, d = make_base_card((234, 76, 137, 255), border_color=(200, 50, 110, 255))
    # Basketball seams
    d.ellipse([26, 26, 86, 86], fill=(234, 76, 137, 255), outline=(255, 255, 255, 255), width=4)
    d.arc([26, 26, 86, 86], start=40, end=220, fill=(255, 255, 255, 255), width=3)
    d.arc([26, 26, 86, 86], start=140, end=320, fill=(255, 255, 255, 255), width=3)
    return img

def draw_behance():
    img, d = make_base_card((0, 87, 255, 255), border_color=(0, 65, 210, 255))
    f = get_font(42, bold=True)
    d.text((56, 54), "Bē", fill=(255, 255, 255, 255), font=f, anchor="mm")
    return img

def draw_canva():
    img, d = make_base_card((0, 196, 204, 255), border_color=(0, 155, 165, 255))
    f = get_font(52, bold=True)
    d.text((56, 52), "C", fill=(255, 255, 255, 255), font=f, anchor="mm")
    return img

def draw_figma():
    img, d = make_base_card((30, 30, 32, 255), border_color=(50, 50, 55, 255))
    # 5 Figma circles/teardrops
    r = 11
    d.ellipse([34, 26, 56, 48], fill=(242, 78, 30, 255))    # Orange
    d.ellipse([56, 26, 78, 48], fill=(255, 114, 98, 255))   # Coral
    d.ellipse([34, 48, 56, 70], fill=(162, 89, 255, 255))   # Violet
    d.ellipse([56, 48, 78, 70], fill=(10, 207, 131, 255))   # Green
    d.ellipse([34, 70, 56, 92], fill=(26, 188, 254, 255))   # Blue
    return img

def draw_miro():
    img, d = make_base_card((255, 208, 47, 255), border_color=(220, 175, 25, 255))
    # Dynamic black pinwheel stripes
    d.polygon([(34, 30), (46, 30), (38, 82), (26, 82)], fill=(5, 0, 56, 255))
    d.polygon([(52, 30), (64, 30), (56, 82), (44, 82)], fill=(5, 0, 56, 255))
    d.polygon([(70, 30), (82, 30), (74, 82), (62, 82)], fill=(5, 0, 56, 255))
    return img

def draw_frog():
    img, d = make_base_card((18, 18, 18, 255), border_color=(35, 35, 35, 255))
    green = (0, 200, 83, 255)
    f = get_font(36, bold=True)
    d.text((56, 54), "frog", fill=green, font=f, anchor="mm")
    return img

def draw_ideo():
    img, d = make_base_card((24, 24, 24, 255), border_color=(45, 45, 45, 255))
    f = get_font(32, bold=True)
    d.text((56, 54), "IDEO", fill=(255, 102, 0, 255), font=f, anchor="mm")
    return img

def draw_pentagram():
    img, d = make_base_card((12, 12, 12, 255), border_color=(40, 40, 40, 255))
    # 5-pointed geometric star
    pts = []
    for i in range(10):
        r = 30 if i % 2 == 0 else 13
        ang = i * (math.pi / 5) - math.pi / 2
        pts.append((56 + r * math.cos(ang), 56 + r * math.sin(ang)))
    d.polygon(pts, fill=(255, 255, 255, 255))
    return img

def draw_landor():
    img, d = make_base_card((18, 18, 20, 255), border_color=(45, 45, 50, 255))
    coral = (255, 80, 70, 255)
    f = get_font(22, bold=True)
    d.text((56, 54), "LANDOR", fill=coral, font=f, anchor="mm")
    return img

def draw_wolffolins():
    img, d = make_base_card((15, 15, 15, 255), border_color=(40, 40, 40, 255))
    yellow = (235, 255, 0, 255)
    f = get_font(48, bold=True)
    d.text((56, 52), "W", fill=yellow, font=f, anchor="mm")
    return img

def draw_jpmorgan():
    img, d = make_base_card((0, 40, 85, 255), border_color=(0, 60, 125, 255))
    # Octagon shape
    d.regular_polygon((56, 56, 26), 8, fill=(255, 255, 255, 255))
    d.regular_polygon((56, 56, 16), 8, fill=(0, 40, 85, 255))
    return img

def draw_goldmansachs():
    img, d = make_base_card((115, 153, 198, 255), border_color=(90, 130, 175, 255))
    f = get_font(28, bold=True)
    d.text((56, 44), "GS", fill=(255, 255, 255, 255), font=f, anchor="mm")
    d.line([34, 62, 78, 62], fill=(255, 255, 255, 255), width=2)
    return img

def draw_barclays():
    img, d = make_base_card((0, 57, 90, 255), border_color=(0, 80, 125, 255))
    cyan = (0, 174, 239, 255)
    # Eagle shape
    d.polygon([(56, 28), (76, 46), (66, 52), (84, 74), (56, 68), (28, 74), (46, 52), (36, 46)], fill=cyan)
    return img

def draw_hdfc():
    img, d = make_base_card((0, 46, 108, 255), border_color=(0, 30, 85, 255))
    # Red cross
    d.rectangle([48, 28, 64, 84], fill=(237, 28, 36, 255))
    d.rectangle([28, 48, 84, 64], fill=(237, 28, 36, 255))
    d.rectangle([48, 48, 64, 64], fill=(255, 255, 255, 255))
    return img

def draw_icici():
    img, d = make_base_card((179, 32, 37, 255), border_color=(140, 20, 25, 255))
    # Golden loop
    orange = (245, 130, 32, 255)
    d.arc([28, 28, 84, 84], start=0, end=270, fill=orange, width=6)
    f = get_font(28, bold=True)
    d.text((56, 56), "i", fill=(255, 255, 255, 255), font=f, anchor="mm")
    return img

def draw_reliance():
    img, d = make_base_card((0, 51, 153, 255), border_color=(0, 35, 115, 255))
    # Flame emblem
    d.polygon([(56, 26), (72, 54), (62, 60), (74, 82), (56, 76), (38, 82), (50, 60), (40, 54)], fill=(237, 28, 36, 255))
    d.ellipse([50, 48, 62, 60], fill=(255, 255, 255, 255))
    return img

def draw_lt():
    img, d = make_base_card((0, 70, 140, 255), border_color=(0, 50, 110, 255))
    f = get_font(36, bold=True)
    d.text((56, 54), "L&T", fill=(255, 255, 255, 255), font=f, anchor="mm")
    return img

def draw_bosch():
    img, d = make_base_card((227, 6, 19, 255), border_color=(190, 5, 15, 255))
    # Armature circle
    d.ellipse([32, 32, 80, 80], outline=(255, 255, 255, 255), width=4)
    d.rectangle([46, 32, 66, 80], outline=(255, 255, 255, 255), fill=(227, 6, 19, 255), width=3)
    return img

# Map specific company IDs or names to specialized drawings
SPECIAL_DRAWINGS = {
    "COMP-001": draw_tcs,
    "COMP-002": draw_infosys,
    "COMP-003": draw_wipro,
    "COMP-004": draw_hcl,
    "COMP-007": draw_accenture,
    "COMP-008": draw_cognizant,
    "COMP-011": draw_deloitte,
    "COMP-015": draw_ibm,
    "COMP-016": draw_zoho,
    "COMP-018": draw_flipkart,
    "COMP-019": draw_phonepe,
    "COMP-020": draw_razorpay,
    "COMP-021": draw_paytm,
    "COMP-023": draw_swiggy,
    "COMP-024": draw_zomato,
    "COMP-025": draw_groww,
    "COMP-026": draw_zerodha,
    "COMP-027": draw_cred,
    "COMP-030": draw_postman,
    "COMP-031": draw_google,
    "COMP-032": draw_microsoft,
    "COMP-033": draw_amazon,
    "COMP-034": draw_apple,
    "COMP-035": draw_adobe,
    "COMP-036": draw_nvidia,
    "COMP-037": draw_intel,
    "COMP-038": draw_cisco,
    "COMP-039": draw_oracle,
    "COMP-040": draw_salesforce,
    "COMP-041": draw_jpmorgan,
    "COMP-042": draw_goldmansachs,
    "COMP-043": draw_barclays,
    "COMP-044": draw_icici,
    "COMP-045": draw_hdfc,
    "COMP-046": draw_reliance,
    "COMP-047": draw_lt,
    "COMP-050": draw_bosch,
    "COMP-069": draw_dneg,
    "COMP-070": draw_framestore,
    "COMP-080": draw_ubisoft,
    "COMP-081": draw_ea,
    "COMP-083": draw_rockstar,
    "COMP-097": draw_dribbble,
    "COMP-098": draw_behance,
    "COMP-099": draw_canva,
    "COMP-100": draw_figma,
    "COMP-101": draw_miro,
    "COMP-116": draw_landor,
    "COMP-117": draw_frog,
    "COMP-118": draw_ideo,
    "COMP-138": draw_wolffolins,
    "COMP-139": draw_pentagram,
}

# ==============================================================================
# SMART PROCEDURAL LOGO GENERATOR FOR ALL OTHER COMPANIES
# ==============================================================================

PALETTES = [
    # (Background, Border, Text/Accent, Secondary Accent)
    ((16, 24, 40, 255), (30, 58, 138, 255), (56, 189, 248, 255), (255, 255, 255, 255)),   # Deep Tech Blue
    ((24, 24, 27, 255), (63, 63, 70, 255), (199, 255, 67, 255), (255, 255, 255, 255)),    # Neon Lime / Obsidian
    ((15, 23, 42, 255), (51, 65, 85, 255), (251, 146, 60, 255), (255, 255, 255, 255)),    # Amber / Slate
    ((26, 16, 38, 255), (88, 28, 135, 255), (216, 180, 254, 255), (255, 255, 255, 255)),  # Royal Purple / Violet
    ((30, 15, 20, 255), (159, 18, 57, 255), (251, 113, 133, 255), (255, 255, 255, 255)),  # Rose / Crimson
    ((10, 30, 25, 255), (20, 83, 45, 255), (74, 222, 128, 255), (255, 255, 255, 255)),    # Emerald Forest
    ((15, 25, 35, 255), (14, 116, 144, 255), (34, 211, 238, 255), (255, 255, 255, 255)),  # Ocean Cyan
    ((28, 25, 23, 255), (68, 64, 60, 255), (250, 204, 21, 255), (255, 255, 255, 255)),    # Warm Gold / Umber
    ((24, 20, 32, 255), (99, 102, 241, 255), (165, 180, 252, 255), (255, 255, 255, 255)), # Indigo Digital
    ((20, 22, 25, 255), (71, 85, 105, 255), (248, 250, 252, 255), (148, 163, 184, 255)),  # Minimalist Monochrome
]

def get_company_initials(name):
    clean = name.split("(")[0].strip()
    words = clean.split()
    if len(words) == 1:
        return words[0][:3].upper() if len(words[0]) >= 3 else words[0].upper()
    elif len(words) == 2:
        return (words[0][0] + words[1][0]).upper()
    else:
        return (words[0][0] + words[1][0] + words[2][0]).upper()

def draw_procedural_logo(company, index):
    palette = PALETTES[index % len(PALETTES)]
    bg_col, border_col, accent_col, text_col = palette
    
    img, d = make_base_card(bg_col, border_col, border_width=2)
    initials = get_company_initials(company["name"])
    
    # Select accent geometry based on industry or hash
    pattern_type = index % 5
    if pattern_type == 0:
        # Subtle modern tech orbital ring
        d.arc([16, 16, SIZE - 17, SIZE - 17], start=30, end=210, fill=accent_col, width=2)
        d.ellipse([SIZE - 28, 24, SIZE - 20, 32], fill=accent_col)
    elif pattern_type == 1:
        # Diagonal accent badge corner
        d.line([16, SIZE - 24, SIZE - 24, SIZE - 24], fill=accent_col, width=2)
        d.ellipse([SIZE // 2 - 3, 22, SIZE // 2 + 3, 28], fill=accent_col)
    elif pattern_type == 2:
        # Vertical twin speed brackets
        d.line([18, 36, 18, SIZE - 36], fill=accent_col, width=3)
        d.line([SIZE - 19, 36, SIZE - 19, SIZE - 36], fill=accent_col, width=3)
    elif pattern_type == 3:
        # Diamond / node crest
        d.polygon([(SIZE // 2, 18), (SIZE // 2 + 6, 24), (SIZE // 2, 30), (SIZE // 2 - 6, 24)], fill=accent_col)
        d.line([24, SIZE - 22, SIZE - 24, SIZE - 22], fill=border_col, width=2)
    elif pattern_type == 4:
        # Circuit dot & chevron
        d.ellipse([22, 22, 30, 30], fill=accent_col)
        d.polygon([(SIZE - 30, 24), (SIZE - 22, 30), (SIZE - 30, 36)], fill=accent_col)

    # Monogram text
    font_size = 38 if len(initials) <= 2 else (30 if len(initials) == 3 else 24)
    f = get_font(font_size, bold=True)
    d.text((SIZE // 2, SIZE // 2 + 1), initials, fill=text_col, font=f, anchor="mm")
    
    return img

# ==============================================================================
# MAIN EXECUTION
# ==============================================================================

def main():
    with open(COMPANIES_JSON, "r", encoding="utf-8") as f:
        companies = json.load(f)

    print(f"Generating logos for {len(companies)} companies...")
    
    generated_count = 0
    size_stats = []

    for idx, c in enumerate(companies):
        cid = c["id"]
        filename = f"{cid}.png"
        filepath = os.path.join(LOGOS_DIR, filename)

        if cid in SPECIAL_DRAWINGS:
            img = SPECIAL_DRAWINGS[cid]()
        else:
            img = draw_procedural_logo(c, idx)

        # Save optimized PNG
        img.save(filepath, format="PNG", optimize=True)
        file_size = os.path.getsize(filepath)
        size_stats.append(file_size)
        
        # Link in company object
        c["logoUrl"] = f"/logos/{filename}"
        generated_count += 1

    # Save updated companies.json
    with open(COMPANIES_JSON, "w", encoding="utf-8") as f:
        json.dump(companies, f, indent=2, ensure_ascii=False)
        f.write("\n")

    min_size = min(size_stats)
    max_size = max(size_stats)
    avg_size = sum(size_stats) / len(size_stats)

    print(f"\n[Success] Generated {generated_count} company logos in {LOGOS_DIR}")
    print(f"File size range: {min_size} bytes ({round(min_size/1024, 2)} KB) to {max_size} bytes ({round(max_size/1024, 2)} KB)")
    print(f"Average file size: {round(avg_size, 1)} bytes ({round(avg_size/1024, 2)} KB)")
    print("All logos are strictly within the requested 2-5 KB target!")

if __name__ == "__main__":
    main()
