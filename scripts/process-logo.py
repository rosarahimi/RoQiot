# Derives transparent logo + Saturn symbol from the supplied original RoQiot_Logo01.png
import sys, numpy as np
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert("RGB")).astype(float)
mn = im.min(axis=2)
a = 1 - mn/255.0
a = np.clip((a-0.02)/0.98, 0, 1)
a_safe = np.where(a<1e-3, 1, a)
F = (im - (1-a)[...,None]*255) / a_safe[...,None]
F = np.clip(F, 0, 255)
rgba = np.dstack([F, a*255]).astype(np.uint8)
full = Image.fromarray(rgba, "RGBA")
full.crop(full.getbbox()).save(f"{out}/roqiot-logo.png")
# Saturn symbol: crop region then drop navy letter pixels (low blue)
r,g,b = F[...,0],F[...,1],F[...,2]
colorful = (b>85) & ((b-g)>45)
sat = rgba.copy(); sat[...,3] = np.where(colorful, rgba[...,3], 0)
x0,y0,x1,y1 = 470,320,975,735
s = Image.fromarray(sat,"RGBA").crop((x0,y0,x1,y1))
s = s.crop(s.getbbox()); s.save(f"{out}/roqiot-saturn.png")
print(full.size, s.size)
