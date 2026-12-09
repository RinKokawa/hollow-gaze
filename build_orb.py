"""Bake radial colour measurements (not image frames) into a standalone viewer."""
from pathlib import Path
import base64, io, json
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parent
gif = Image.open(root / 'image.gif')
# One 256 x 48 polar tile per time sample. Preserve fine radial detail in
# the rings, spend fewer samples on the diffuse background beyond 156px.
W,H=256,48
atlas=Image.new('RGB',(8*W,((gif.n_frames+7)//8)*H))
r=np.arange(W); r=np.where(r<156,r,156+(r-156)*2.6)
a=np.arange(H)[:,None]*2*np.pi/H
x=np.clip(np.rint(319+r*np.cos(a)).astype(int),0,639)
y=np.clip(np.rint(241+r*np.sin(a)).astype(int),0,479)
Y,X=np.ogrid[:480,:640]; local=(X>318)&(Y>241)&(np.hypot(X-341,Y-276)<28)
keys=[]; end=0
for k in range(gif.n_frames):
    gif.seek(k); img=np.array(gif.convert('RGB')); samples=img[y,x].copy()
    # Suppress the satellite while measuring the underlying concentric bands.
    rings=np.median(samples[12:46],axis=0)
    blend=np.clip((115-r)/15,0,1)[None,:,None]
    tile=np.uint8(samples*(1-blend)+rings*blend)
    atlas.paste(Image.fromarray(tile),((k%8)*W,(k//8)*H))
    by,bx=np.where(local & (img[:,:,0]>214)); end+=gif.info['duration']
    keys.append([end,round(bx.mean()-319,2),round(by.mean()-241,2),round(np.sqrt(len(bx)/np.pi),2)])
buf=io.BytesIO(); atlas.save(buf,'PNG'); data=base64.b64encode(buf.getvalue()).decode()
for name in ('orb-study','orb-gallery'):
    page=(root/f'{name}.template.html').read_text(encoding='utf-8')
    (root/f'{name}.html').write_text(page.replace('KEY_DATA',json.dumps(keys)).replace('ATLAS_DATA',data),encoding='utf-8')
