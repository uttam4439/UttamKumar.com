#!/usr/bin/env python3
"""
Generates crisp, authentic, lightweight PNG logos (well under 5KB) for:
1. JioStar (jiostar.png) - Vibrant Magenta Jio circle + Disney Star
2. Green Gold TV / Animation (greengold.png) - Emerald green + Golden sun & GG emblem
3. MapmyIndia / Mappls (mapmyindia.png) - Crimson Map Pin + Cyan GPS navigation
4. Pocket FM (pocketfm.png) - Crimson Red Pocket + Audio Play
5. InMobi / Glance (inmobi.png) - Midnight + Electric Cyan & Purple Glance AI Loop
6. Nazara Technologies (nazara.png) - Gaming geometric N + Electric lime dot
7. Kuku FM (kukufm.png) - Coral orange + White headphones & soundwave
8. Stage OTT (stage.png) - Cinematic Burgundy + Crimson Ribbon S & Golden Spotlight
"""

import base64
import math
import os
import struct
import zlib

SIZE = 96  # 96x96 RGBA pixels (Retina 3x for 32x32 to 48x48 UI badges)


def make_png(width, height, pixels):
    raw = bytearray()
    for y in range(height):
        raw.append(0)  # filter type 0
        for x in range(width):
            raw.extend(pixels[y * width + x])
    compressed = zlib.compress(bytes(raw), level=9)
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)

    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))

    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", compressed)
        + chunk(b"IEND", b"")
    )


class Canvas:
    def __init__(self, size, bg_color=(17, 19, 16, 255)):
        self.size = size
        self.pixels = [list(bg_color) for _ in range(size * size)]

    def set_pixel(self, x, y, color):
        if 0 <= x < self.size and 0 <= y < self.size:
            idx = y * self.size + x
            alpha = color[3] / 255.0
            if alpha >= 1.0:
                self.pixels[idx] = list(color)
            elif alpha > 0:
                cur = self.pixels[idx]
                r = int(color[0] * alpha + cur[0] * (1.0 - alpha))
                g = int(color[1] * alpha + cur[1] * (1.0 - alpha))
                b = int(color[2] * alpha + cur[2] * (1.0 - alpha))
                self.pixels[idx] = [r, g, b, 255]

    def fill_rounded_rect(self, x0, y0, x1, y1, radius, color):
        for y in range(max(0, int(y0)), min(self.size, int(y1))):
            for x in range(max(0, int(x0)), min(self.size, int(x1))):
                dx = 0
                dy = 0
                if x < x0 + radius:
                    dx = (x0 + radius) - x
                elif x > x1 - radius - 1:
                    dx = x - (x1 - radius - 1)

                if y < y0 + radius:
                    dy = (y0 + radius) - y
                elif y > y1 - radius - 1:
                    dy = y - (y1 - radius - 1)

                if dx > 0 and dy > 0:
                    dist = math.sqrt(dx * dx + dy * dy)
                    if dist <= radius:
                        cov = max(0.0, min(1.0, radius - dist + 0.5))
                        c = list(color)
                        c[3] = int(c[3] * cov)
                        self.set_pixel(x, y, tuple(c))
                else:
                    self.set_pixel(x, y, color)

    def stroke_rounded_rect(self, x0, y0, x1, y1, radius, thickness, color):
        half = thickness / 2.0
        for y in range(max(0, int(y0 - half)), min(self.size, int(y1 + half))):
            for x in range(max(0, int(x0 - half)), min(self.size, int(x1 + half))):
                # Distance to outer and inner bounds
                if x0 <= x < x1 and y0 <= y < y1:
                    # Inside outer rect
                    edge_dist = min(x - x0, x1 - 1 - x, y - y0, y1 - 1 - y)
                    if edge_dist < thickness:
                        self.set_pixel(x, y, color)

    def fill_circle(self, cx, cy, radius, color):
        r_int = int(math.ceil(radius))
        for y in range(int(cy - r_int), int(cy + r_int + 1)):
            for x in range(int(cx - r_int), int(cx + r_int + 1)):
                d = math.hypot(x - cx, y - cy)
                if d <= radius:
                    cov = max(0.0, min(1.0, radius - d + 0.5))
                    c = list(color)
                    c[3] = int(c[3] * cov)
                    self.set_pixel(x, y, tuple(c))

    def stroke_circle(self, cx, cy, radius, thickness, color):
        half = thickness / 2.0
        r_int = int(math.ceil(radius + half))
        for y in range(int(cy - r_int), int(cy + r_int + 1)):
            for x in range(int(cx - r_int), int(cx + r_int + 1)):
                d = math.hypot(x - cx, y - cy)
                diff = abs(d - radius)
                if diff <= half:
                    cov = max(0.0, min(1.0, half - diff + 0.5))
                    c = list(color)
                    c[3] = int(c[3] * cov)
                    self.set_pixel(x, y, tuple(c))

    def fill_triangle(self, p1, p2, p3, color):
        min_x = max(0, int(min(p1[0], p2[0], p3[0])))
        max_x = min(self.size - 1, int(max(p1[0], p2[0], p3[0])))
        min_y = max(0, int(min(p1[1], p2[1], p3[1])))
        max_y = min(self.size - 1, int(max(p1[1], p2[1], p3[1])))

        def edge(a, b, c):
            return (c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])

        for y in range(min_y, max_y + 1):
            for x in range(min_x, max_x + 1):
                p = (x + 0.5, y + 0.5)
                w1 = edge(p1, p2, p)
                w2 = edge(p2, p3, p)
                w3 = edge(p3, p1, p)
                if (w1 >= 0 and w2 >= 0 and w3 >= 0) or (w1 <= 0 and w2 <= 0 and w3 <= 0):
                    self.set_pixel(x, y, color)

    def draw_star(self, cx, cy, r_outer, r_inner, points, color):
        pts = []
        angle = -math.pi / 2
        step = math.pi / points
        for i in range(points * 2):
            r = r_outer if i % 2 == 0 else r_inner
            pts.append((cx + r * math.cos(angle), cy + r * math.sin(angle)))
            angle += step

        for i in range(len(pts)):
            p1 = (cx, cy)
            p2 = pts[i]
            p3 = pts[(i + 1) % len(pts)]
            self.fill_triangle(p1, p2, p3, color)


def generate_jiostar(out_path):
    # Official JioStar: Dark background tile with signature Jio Vivid Magenta (#D9008D) circle + Disney Star
    c = Canvas(SIZE, bg_color=(12, 14, 24, 255))
    c.fill_rounded_rect(0, 0, SIZE, SIZE, 18, (16, 19, 32, 255))
    c.stroke_rounded_rect(0, 0, SIZE, SIZE, 18, 1, (43, 46, 39, 255))

    # Jio Magenta Badge (Left)
    c.fill_circle(36, 48, 24, (217, 0, 141, 255))  # #D9008D Jio signature magenta
    c.stroke_circle(36, 48, 24, 1.5, (255, 255, 255, 180))

    # "Jio" stylized letters in pure white:
    # J: vertical hook
    c.fill_rounded_rect(25, 40, 29, 54, 2, (255, 255, 255, 255))
    c.fill_rounded_rect(21, 51, 29, 56, 2, (255, 255, 255, 255))
    # i: dot + stem
    c.fill_circle(34, 38, 2.2, (255, 255, 255, 255))
    c.fill_rounded_rect(32, 42, 36, 55, 1.5, (255, 255, 255, 255))
    # o: circular loop
    c.fill_circle(44, 48, 6.5, (255, 255, 255, 255))
    c.fill_circle(44, 48, 3.2, (217, 0, 141, 255))

    # Disney Star: Golden 5-point radiant star on the right side
    c.draw_star(70, 48, 23, 9.5, 5, (255, 140, 0, 255))   # Warm orange outer
    c.draw_star(70, 48, 17, 7.0, 5, (255, 198, 40, 255))  # Brilliant gold mid
    c.draw_star(70, 48, 9, 3.8, 5, (255, 250, 180, 255))  # Bright spark core

    # Subtle modern brand accent bar
    c.fill_rounded_rect(18, 82, 78, 85, 1.5, (199, 255, 67, 240))

    data = make_png(SIZE, SIZE, c.pixels)
    with open(out_path, "wb") as f:
        f.write(data)
    print(f"JioStar: {len(data)} bytes")
    return data


def generate_greengold(out_path):
    # Green Gold Animation: Emerald green base + Golden sun of Chhota Bheem
    c = Canvas(SIZE, bg_color=(10, 44, 20, 255))
    c.fill_rounded_rect(0, 0, SIZE, SIZE, 18, (14, 58, 28, 255))
    c.stroke_rounded_rect(0, 0, SIZE, SIZE, 18, 1, (43, 46, 39, 255))

    # Golden sunburst (12 rays)
    c.draw_star(48, 48, 32, 20, 12, (245, 158, 11, 230))
    c.draw_star(48, 48, 25, 16, 12, (251, 191, 36, 255))

    # Golden sun core
    c.fill_circle(48, 48, 17, (254, 240, 138, 255))

    # Animated playful eyes (Chhota Bheem hallmark)
    c.fill_circle(42, 45, 2.5, (14, 58, 28, 255))
    c.fill_circle(54, 45, 2.5, (14, 58, 28, 255))
    c.fill_circle(42, 44.5, 1.0, (255, 255, 255, 255))
    c.fill_circle(54, 44.5, 1.0, (255, 255, 255, 255))

    # Smile
    for x in range(43, 54):
        y = 52 + int(math.sin((x - 43) / 10.0 * math.pi) * 3)
        c.fill_circle(x, y, 1.2, (14, 58, 28, 255))

    # Outer emerald ring
    c.stroke_circle(48, 48, 38, 2.5, (199, 255, 67, 240))

    data = make_png(SIZE, SIZE, c.pixels)
    with open(out_path, "wb") as f:
        f.write(data)
    print(f"Green Gold: {len(data)} bytes")
    return data


def generate_mapmyindia(out_path):
    # MapmyIndia / Mappls: Deep navy + Crimson red teardrop pin + Cyan GPS arrow
    c = Canvas(SIZE, bg_color=(18, 22, 33, 255))
    c.fill_rounded_rect(0, 0, SIZE, SIZE, 18, (23, 29, 44, 255))
    c.stroke_rounded_rect(0, 0, SIZE, SIZE, 18, 1, (43, 46, 39, 255))

    # Teardrop map pin (Crimson Red)
    c.fill_circle(48, 40, 22, (239, 68, 68, 255))
    c.fill_triangle((30, 44), (66, 44), (48, 74), (239, 68, 68, 255))

    # Concentric white target ring
    c.fill_circle(48, 40, 10, (255, 255, 255, 255))
    c.fill_circle(48, 40, 5, (14, 165, 233, 255))  # Cyan GPS core

    # Cyan navigation compass needle at bottom
    c.fill_triangle((48, 77), (39, 87), (48, 84), (6, 182, 212, 255))
    c.fill_triangle((48, 77), (57, 87), (48, 84), (14, 165, 233, 255))

    data = make_png(SIZE, SIZE, c.pixels)
    with open(out_path, "wb") as f:
        f.write(data)
    print(f"MapmyIndia: {len(data)} bytes")
    return data


def generate_pocketfm(out_path):
    # Pocket FM: Signature cherry red (#E11D48) with white pocket & play button
    c = Canvas(SIZE, bg_color=(200, 20, 50, 255))
    c.fill_rounded_rect(0, 0, SIZE, SIZE, 18, (225, 29, 72, 255))
    c.stroke_rounded_rect(0, 0, SIZE, SIZE, 18, 1, (43, 46, 39, 255))

    # White pocket container
    c.fill_rounded_rect(24, 24, 72, 72, 12, (255, 255, 255, 255))

    # Red inner pocket inset
    c.fill_rounded_rect(29, 29, 67, 67, 9, (225, 29, 72, 255))

    # Crisp white playback triangle
    c.fill_triangle((42, 36), (42, 60), (62, 48), (255, 255, 255, 255))

    # Concentric audio wave ripple
    c.stroke_circle(48, 48, 28, 2.5, (255, 255, 255, 210))

    data = make_png(SIZE, SIZE, c.pixels)
    with open(out_path, "wb") as f:
        f.write(data)
    print(f"Pocket FM: {len(data)} bytes")
    return data


def generate_inmobi(out_path):
    # InMobi / Glance: Space midnight + Vibrant Cyan & Violet smart lockscreen loop
    c = Canvas(SIZE, bg_color=(10, 14, 24, 255))
    c.fill_rounded_rect(0, 0, SIZE, SIZE, 18, (16, 22, 38, 255))
    c.stroke_rounded_rect(0, 0, SIZE, SIZE, 18, 1, (43, 46, 39, 255))

    # Glance loop rings (Cyan to Violet)
    c.stroke_circle(48, 48, 26, 7, (6, 182, 212, 255))    # Cyan #06B6D4
    c.stroke_circle(48, 48, 26, 5, (59, 130, 246, 255))   # Electric blue
    c.stroke_circle(54, 48, 17, 4.5, (139, 92, 246, 255)) # Violet smart iris

    # Glowing AI lockscreen core
    c.fill_circle(48, 48, 8, (103, 232, 249, 255))
    c.fill_circle(48, 48, 4, (255, 255, 255, 255))

    data = make_png(SIZE, SIZE, c.pixels)
    with open(out_path, "wb") as f:
        f.write(data)
    print(f"InMobi: {len(data)} bytes")
    return data


def generate_nazara(out_path):
    # Nazara: Dark gaming slate + Dual orange/red wings + Electric lime dot
    c = Canvas(SIZE, bg_color=(13, 17, 28, 255))
    c.fill_rounded_rect(0, 0, SIZE, SIZE, 18, (18, 25, 42, 255))
    c.stroke_rounded_rect(0, 0, SIZE, SIZE, 18, 1, (43, 46, 39, 255))

    # Left gaming wing (Orange)
    c.fill_triangle((26, 70), (44, 26), (44, 70), (249, 115, 22, 255))
    # Right gaming wing (Crimson Red)
    c.fill_triangle((52, 26), (52, 70), (70, 26), (239, 68, 68, 255))
    # Center white gaming connection bridge
    c.fill_triangle((40, 36), (56, 60), (48, 48), (255, 255, 255, 255))

    # Electric lime gaming crosshair dot
    c.fill_circle(48, 24, 4.5, (199, 255, 67, 255))

    data = make_png(SIZE, SIZE, c.pixels)
    with open(out_path, "wb") as f:
        f.write(data)
    print(f"Nazara: {len(data)} bytes")
    return data


def generate_kukufm(out_path):
    # Kuku FM: Signature Coral Orange (#FC5238) with White DJ Headphones & Sound Wave
    c = Canvas(SIZE, bg_color=(235, 65, 40, 255))
    c.fill_rounded_rect(0, 0, SIZE, SIZE, 18, (252, 82, 56, 255))
    c.stroke_rounded_rect(0, 0, SIZE, SIZE, 18, 1, (43, 46, 39, 255))

    # White DJ headphones band
    c.stroke_circle(48, 48, 23, 5, (255, 255, 255, 255))

    # White ear cups
    c.fill_rounded_rect(21, 42, 31, 62, 5, (255, 255, 255, 255))
    c.fill_rounded_rect(65, 42, 75, 62, 5, (255, 255, 255, 255))

    # Coral ear cushion insets
    c.fill_rounded_rect(24, 46, 29, 58, 3, (252, 82, 56, 255))
    c.fill_rounded_rect(67, 46, 72, 58, 3, (252, 82, 56, 255))

    # Audio equalizer soundwave bars in white
    for i, h in enumerate([8, 16, 22, 16, 8]):
        x = 39 + i * 4.5
        c.fill_rounded_rect(x, int(48 - h / 2), x + 2.5, int(48 + h / 2), 1, (255, 255, 255, 255))

    data = make_png(SIZE, SIZE, c.pixels)
    with open(out_path, "wb") as f:
        f.write(data)
    print(f"Kuku FM: {len(data)} bytes")
    return data


def generate_stage(out_path):
    # Stage OTT: Cinematic Dark Burgundy (#1F0A14) + Crimson Curtain Ribbon S & Spotlight
    c = Canvas(SIZE, bg_color=(26, 10, 18, 255))
    c.fill_rounded_rect(0, 0, SIZE, SIZE, 18, (34, 14, 24, 255))
    c.stroke_rounded_rect(0, 0, SIZE, SIZE, 18, 1, (43, 46, 39, 255))

    # Crimson ribbon "S" of Stage OTT
    c.fill_rounded_rect(26, 26, 68, 36, 4, (225, 29, 72, 255))
    c.fill_rounded_rect(26, 36, 40, 52, 4, (225, 29, 72, 255))
    c.fill_rounded_rect(26, 48, 68, 58, 4, (225, 29, 72, 255))
    c.fill_rounded_rect(54, 54, 68, 70, 4, (225, 29, 72, 255))
    c.fill_rounded_rect(26, 66, 68, 76, 4, (225, 29, 72, 255))

    # Spotlight gold dot & rays
    c.fill_circle(68, 26, 5.5, (255, 215, 0, 255))
    c.fill_circle(68, 26, 2.5, (255, 255, 255, 255))

    data = make_png(SIZE, SIZE, c.pixels)
    with open(out_path, "wb") as f:
        f.write(data)
    print(f"Stage: {len(data)} bytes")
    return data


def generate_ts_data_module(logos_dict, out_ts_path):
    lines = [
        "// Auto-generated by scripts/generate_logos.py - do not edit manually.",
        "// Provides embedded high-resolution, lightweight PNG data-URIs (under 5KB each)",
        "// to guarantee 100% reliable, zero-latency logo rendering across all base paths.",
        "",
        "export const COMPANY_PNG_LOGOS: Record<string, string> = {",
    ]
    for key, png_bytes in logos_dict.items():
        b64 = base64.b64encode(png_bytes).decode("ascii")
        data_uri = f"data:image/png;base64,{b64}"
        lines.append(f"  {repr(key)}: {repr(data_uri)},")
    lines.append("};")
    lines.append("")
    lines.append("export function getCompanyPngLogo(keyOrName: string): string | undefined {")
    lines.append("  if (!keyOrName) return undefined;")
    lines.append("  const direct = COMPANY_PNG_LOGOS[keyOrName];")
    lines.append("  if (direct) return direct;")
    lines.append("  const normalized = keyOrName.toLowerCase().replace(/[^a-z0-9]/g, '');")
    lines.append("  for (const [k, v] of Object.entries(COMPANY_PNG_LOGOS)) {")
    lines.append("    const kNorm = k.toLowerCase().replace(/[^a-z0-9]/g, '');")
    lines.append("    if (normalized.includes(kNorm) || kNorm.includes(normalized)) {")
    lines.append("      return v;")
    lines.append("    }")
    lines.append("  }")
    lines.append("  return undefined;")
    lines.append("}")
    lines.append("")

    with open(out_ts_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print(f"Generated TypeScript data module: {out_ts_path}")


def main():
    target_dir = os.path.join(os.path.dirname(__file__), "..", "public", "logos")
    os.makedirs(target_dir, exist_ok=True)

    logos = {
        "jiostar": generate_jiostar(os.path.join(target_dir, "jiostar.png")),
        "greengold": generate_greengold(os.path.join(target_dir, "greengold.png")),
        "mapmyindia": generate_mapmyindia(os.path.join(target_dir, "mapmyindia.png")),
        "pocketfm": generate_pocketfm(os.path.join(target_dir, "pocketfm.png")),
        "inmobi": generate_inmobi(os.path.join(target_dir, "inmobi.png")),
        "nazara": generate_nazara(os.path.join(target_dir, "nazara.png")),
        "kukufm": generate_kukufm(os.path.join(target_dir, "kukufm.png")),
        "stage": generate_stage(os.path.join(target_dir, "stage.png")),
    }

    # Also map by ID and aliases
    expanded = {}
    aliases = {
        "jiostar": ["COMP-052", "JioStar", "/logos/jiostar.png"],
        "greengold": ["COMP-051", "Green Gold TV", "Green Gold Animation", "/logos/greengold.png"],
        "mapmyindia": ["COMP-053", "MapmyIndia", "MapmyIndia (Mappls)", "Mappls", "/logos/mapmyindia.png"],
        "pocketfm": ["COMP-054", "Pocket FM", "/logos/pocketfm.png"],
        "inmobi": ["COMP-055", "InMobi", "InMobi (Glance)", "Glance", "/logos/inmobi.png"],
        "nazara": ["COMP-057", "Nazara Tech", "Nazara Technologies", "/logos/nazara.png"],
        "kukufm": ["COMP-056", "Kuku FM", "/logos/kukufm.png"],
        "stage": ["COMP-058", "Stage OTT", "Stage", "/logos/stage.png"],
    }
    for base_key, png_data in logos.items():
        expanded[base_key] = png_data
        for alias in aliases.get(base_key, []):
            expanded[alias] = png_data

    ts_path = os.path.join(os.path.dirname(__file__), "..", "src", "data", "companyLogos.ts")
    generate_ts_data_module(expanded, ts_path)
    print("All 8 real PNG logos generated and embedded successfully!")


if __name__ == "__main__":
    main()
