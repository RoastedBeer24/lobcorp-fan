# Composes the 1.76 MHz containment strip: Gemini frames (held 2 each) + sliding glitch rows + the PixelFX overlay.
# Run from a folder holding radiofx/ (PixelFX --sheet output of status/lc-radio-tile, impacts/lc-radio-burst,
# status/lc-radio-glitch) and u176/1x_native/ (assets/gemini/176mhz); writes out176/.
import json, random
from PIL import Image
R='radiofx/'; G='u176/1x_native/'
def frames(k, w, h):
  im=Image.open(R+k+'.png').convert('RGBA'); cols=im.width//w; n=len(json.load(open(R+k+'.json'))['frames'])
  return [im.crop(((i%cols)*w,(i//cols)*h,(i%cols)*w+w,(i//cols)*h+h)) for i in range(n)]
def strip(fs):
  w,h=fs[0].size; o=Image.new('RGBA',(w*len(fs),h),(0,0,0,0))
  for i,f in enumerate(fs): o.paste(f,(i*w,0))
  return o
def demag(im):
  im=im.convert('RGBA'); px=im.load()
  for y in range(im.height):
    for x in range(im.width):
      p=px[x,y]
      if p[0]>240 and p[1]<20 and p[2]>240: px[x,y]=(0,0,0,0)
  return im
tile=frames('status/lc-radio-tile/lc-radio-tile',16,16); strip(tile).save('out176/fx_radio_tile.png')
burst=frames('impacts/lc-radio-burst/lc-radio-burst',32,32)
while burst and burst[-1].getbbox() is None: burst.pop()
strip(burst).save('out176/fx_radio_burst.png')
base=demag(Image.open(G+'asset1_containment_idle_8f.png'))
bf=[base.crop((i*32,0,i*32+32,32)) for i in range(8)]
ov=frames('status/lc-radio-glitch/lc-radio-glitch',32,32)
rnd=random.Random(176); out=[]
for i in range(16):
  f=bf[i//2].copy()
  rows=[rnd.randrange(8,28)] + ([rnd.randrange(8,28)] if i%3==0 else [])
  for y in rows:
    dx=rnd.choice([-3,-2,2,3]); row=f.crop((0,y,32,y+1)); f.paste((0,0,0,0),(0,y,32,y+1)); f.paste(row,(dx,y),row)
  f.alpha_composite(ov[i]); out.append(f)
strip(out).save('out176/abno_176mhz.png')
demag(Image.open(G+'asset6_portrait_48x48.png')).save('out176/abno_176mhz_portrait.png')
demag(Image.open(G+'asset4_ego_suit_noise.png')).save('out176/suit_noise_src.png')
demag(Image.open(G+'asset5_ego_gift_noise_brooch.png')).save('out176/gift_noise_src.png')
def big(im,s=6): return im.resize((im.width*s,im.height*s),Image.NEAREST)
bg=(36,37,46,255); t3=Image.new('RGBA',(48,48),(0,0,0,0))
for yy in range(3):
  for xx in range(3): t3.paste(tile[0],(xx*16,yy*16),tile[0])
items=[big(strip(out[:8]),4),big(strip(out[8:]),4),big(strip(burst),4),big(strip(tile),6),big(t3,6)]
W=max(i.width for i in items)+20; H=sum(i.height+14 for i in items)+10
pv=Image.new('RGBA',(W,H),bg); y=10
for it in items: pv.alpha_composite(it,(10,y)); y+=it.height+14
pv.save('out176/preview.png'); print('burst',len(burst),'tile',len(tile),pv.size)
