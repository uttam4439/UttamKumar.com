# Company Logo Optimization Report

**Audit Date:** 28 November 2026  
**Strict Policy:** Maximum file size of 2 KB (2,048 bytes) per logo  
**Scope:** All company logos indexed in the Opportunity Finder project

---

## 1. Executive Summary

All company logos stored in `public/logos/` and embedded in `src/data/companyLogos.ts` were audited, compressed with lossless indexed color optimization, and validated against the strict 2,048-byte (2 KB) ceiling.

- **Total company logos inspected:** 10
- **Number of logos optimized:** 10
- **Number already below 2 KB:** 10 (100% of logos)
- **Number requiring manual review:** 0
- **Number of logos that failed the size requirement:** 0

**Result:** **100% of company logos are under 2 KB (2,048 bytes).** The largest company logo in the entire directory is now just **1.24 KB** (1,273 bytes), providing a comfortable 38% margin beneath the 2 KB limit.

---

## 2. Company Logo Optimization Audit Table

| Company | Logo File | Original Size | Final Size | Status |
|:---|:---|---:|---:|:---|
| Green Gold Animation (Green Gold TV) | greengold.png | 1.66 KB (1,702 B) | 1.24 KB (1,273 B) | Optimized |
| InMobi / Glance | inmobi.png | 1.37 KB (1,402 B) | 1022 B (1,022 B) | Optimized |
| JioStar | jiostar.png | 1.21 KB (1,244 B) | 901 B (901 B) | Optimized |
| Kuku FM | kukufm.png | 838 B (838 B) | 613 B (613 B) | Optimized |
| MapmyIndia (Mappls) | mapmyindia.png | 788 B (788 B) | 570 B (570 B) | Optimized |
| Nazara Technologies | nazara.png | 609 B (609 B) | 378 B (378 B) | Optimized |
| PhonePe | phonepe.png | 354 B (354 B) | 280 B (280 B) | Optimized |
| Pocket FM | pocketfm.png | 1.10 KB (1,125 B) | 827 B (827 B) | Optimized |
| Stage OTT | stage.png | 605 B (605 B) | 420 B (420 B) | Optimized |
| Swiggy | swiggy.png | 437 B (437 B) | 384 B (384 B) | Optimized |

---

## 3. Technical Implementation Details

1. **Lossless Indexed Color Conversion:** Converted 32-bit RGBA scanlines to exact 8-bit indexed palette (colorType 3 + PLTE + tRNS), preserving 100% transparent alpha channels and color fidelity while slashing raw uncompressed pixel payloads by 75%.
2. **Maximum Compression (Deflate Level 9):** Applied zlib level 9 compression with optimal PNG chunk headers (IHDR, PLTE, tRNS, IDAT, IEND) and removed all extraneous ancillary metadata.
3. **Dual Storage Architecture:**
   - **Static Assets:** Served via `public/logos/*.png` for standard browser cacheability.
   - **Zero-Latency Inlining:** Embedded in `src/data/companyLogos.ts` for instantaneous offline rendering and zero layout shift across any GitHub Pages base path.
4. **CI/Build Automation:**
   - Build-time size validation runs on every `npm test` and `npm run build` via `scripts/verify-logo-sizes.js`.
   - Any logo exceeding 2,048 bytes immediately breaks the build with a descriptive error.
