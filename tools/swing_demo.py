# Swing demo the way the game engine renders it: scale the scene up first (camera zoom),
# then rotate the single straight baton sprite at screen resolution -> it stays straight.
import math
from PIL import Image
base='/home/user/lobcorp-fan/assets/'
Z=8
emp=Image.open(base+'characters/employee_tiny/employee_short.png').convert('RGBA')
bat=Image.open(base+'weapons/baton_tiny.png').convert('RGBA')
empZ=emp.resize((emp.width*Z,emp.height*Z),Image.NEAREST)
batZ=bat.resize((bat.width*Z,bat.height*Z),Image.NEAREST)
W,H=48*Z,36*Z; cx,cy=14*Z,12*Z
def frame(ang,off,bob=0):
    f=Image.new('RGBA',(W,H),(58,58,66,255))
    f.paste((40,40,48,255),(cx+3*Z,cy+15*Z,cx+10*Z,cy+16*Z))
    f.alpha_composite(empZ,(cx,cy+bob*Z))
    r=batZ.rotate(ang,resample=Image.NEAREST,expand=True)   # rotate at zoomed resolution
    px=cx+7*Z+off[0]*Z-r.width//2; py=cy+7*Z+off[1]*Z-r.height//2
    f.alpha_composite(r,(int(px),int(py)))
    return f
frames=[];durs=[]
for t in range(10):
    frames.append(frame(0,(10,round(math.sin(t*0.6)*1.2)),round(math.sin(t*0.5)*0.6))); durs.append(110)
# wind-up then fast arc on the facing side; angle follows the arc so the baton points outward
for i,th in enumerate([-100,-80,-50,-15,20,45,55,40,10]):
    R=12; off=(R*math.cos(math.radians(th)), R*math.sin(math.radians(th))+1)
    frames.append(frame(-90-th,off)); durs.append(40 if 1<i<7 else 80)
for t in range(4): frames.append(frame(0,(10,0))); durs.append(110)
pal=[fr.convert('P',palette=Image.ADAPTIVE) for fr in frames]
pal[0].save('/home/user/lobcorp-fan/preview_swing_engine.gif',save_all=True,append_images=pal[1:],duration=durs,loop=0)
strip=Image.new('RGBA',(W//2*5,H//2))
for i,k in enumerate([10,12,13,14,15]): strip.paste(frames[k].resize((W//2,H//2),Image.NEAREST),(i*W//2,0))
strip.save('/tmp/claude-0/s/159118709819/scratchpad/swing_strip.png')
