# Composite PixelFX holy/sunburst behind One Sin (preview of in-game look)
import json, math
from PIL import Image
A='/home/user/lobcorp-fan/assets/'
d=json.load(open(A+'fx/holy/abno-halo/abno-halo.json')); sheet=Image.open(A+'fx/holy/abno-halo/abno-halo.png').convert('RGBA')
one=Image.open(A+'abnormalities/one_sin/one_sin.png').convert('RGBA')
W,H,SC=72,64,6; frames=[];durs=[]
fl=d['frames'] if isinstance(d['frames'],list) else list(d['frames'].values())
for i in range(0,180,3):
    f=fl[i]['frame']; fx=sheet.crop((f['x'],f['y'],f['x']+f['w'],f['y']+f['h']))
    bg=Image.new('RGBA',(W,H),(30,30,38,255))
    bob=round(math.sin(i/180*2*math.pi*2)*1)
    ox,oy=W//2-10,H//2-9+bob          # sprite top-left; skull centre is (10,8) in sprite
    bg.alpha_composite(fx,(ox+10-32,oy+8-32))
    bg.alpha_composite(one,(ox,oy))
    frames.append(bg.resize((W*SC,H*SC),Image.NEAREST).convert('P',palette=Image.ADAPTIVE)); durs.append(66)
frames[0].save('/home/user/lobcorp-fan/preview_one_sin_halo.gif',save_all=True,append_images=frames[1:],duration=durs,loop=0)
frames[10].convert('RGBA').save('/tmp/claude-0/s/159118709819/scratchpad/halo_frame.png')
