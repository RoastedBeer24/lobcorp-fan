# Demo: a single upright weapon sprite floats beside the employee and is never rotated.
# Attack = quick lunge toward the facing side + a slash effect (placeholder for a PixelFX effect).
import math
from PIL import Image
base='/home/user/lobcorp-fan/assets/'
emp=Image.open(base+'characters/employee_tiny/employee_short.png').convert('RGBA')
bat=Image.open(base+'weapons/baton_tiny.png').convert('RGBA')
BG=(58,58,66,255); W,H=48,32; SC=8; cx,cy=12,10
SL=[(236,240,250,255),(170,190,220,255),(110,130,170,255)]
def frame(t,woff,slash=None):
    f=Image.new('RGBA',(W,H),BG)
    for x in range(cx+3,cx+10): f.putpixel((x,cy+15),(40,40,48,255))
    f.alpha_composite(emp,(cx,cy+round(math.sin(t*0.5)*0.6)))
    if slash is not None:   # simple arc in front, fading
        for k,a in enumerate(range(-70,71,10)):
            r=12; x=cx+12+round(r*math.cos(math.radians(a))); y=cy+7+round(r*math.sin(math.radians(a)))
            if 0<=x<W and 0<=y<H: f.putpixel((x,y),SL[min(slash,2)])
    f.alpha_composite(bat,(cx+15+woff[0],cy-1+woff[1]))
    return f
frames=[];durs=[]
for t in range(12):
    frames.append(frame(t,(0,round(math.sin(t*0.52)*1.2)))); durs.append(110)
for wo,sl,d in [((-2,-2),None,90),((6,1),0,45),((9,2),1,45),((7,2),2,60),((3,1),None,80),((0,0),None,110)]:
    frames.append(frame(0,wo,sl)); durs.append(d)
for t in range(4): frames.append(frame(t,(0,0))); durs.append(110)
big=[fr.resize((W*SC,H*SC),Image.NEAREST).convert('P',palette=Image.ADAPTIVE) for fr in frames]
big[0].save('/home/user/lobcorp-fan/preview_float_weapon.gif',save_all=True,append_images=big[1:],duration=durs,loop=0)
print(len(frames))
