#!/usr/bin/env python3
"""Contact sheet of stills:  python3 sheet.py stills/x sheet.jpg [cols]"""
import sys, glob
from PIL import Image
d, out = sys.argv[1], sys.argv[2]; W = int(sys.argv[3]) if len(sys.argv) > 3 else 7
fs = sorted(glob.glob(d + "/f*.jpg"))
rows = (len(fs) + W - 1) // W
# JPEG caps at 65500 px per side: shrink tiles so the sheet stays under 58000 px tall.
scale = min(1.0, 58000 / max(1, rows * 480))
tw, th = max(1, int(270 * scale)), max(1, int(480 * scale))
ims = [Image.open(f).resize((tw, th)) for f in fs]
sh = Image.new("RGB", (tw * min(W, len(ims)), th * rows))
for i, im in enumerate(ims): sh.paste(im, ((i % W) * tw, (i // W) * th))
sh.save(out, quality=88); print(out, len(ims), "tile", tw, "x", th, "sheet", sh.size)
