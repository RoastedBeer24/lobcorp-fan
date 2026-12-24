from PIL import Image
PAL={'.':(0,0,0,0),'O':(30,28,40,255),'H':(66,48,44,255),'h':(98,74,64,255),
'S':(242,204,176,255),'s':(214,168,142,255),'E':(30,28,40,255),'W':(238,238,242,255),
'R':(196,44,52,255),'J':(46,46,58,255),'j':(74,74,90,255),'P':(36,36,46,255),'g':(112,116,130,255),'G':(150,156,170,255),'a':(244,186,84,255),'A':(206,128,48,255),'v':(124,132,160,255),'V':(84,90,118,255),'T':(120,78,58,255),'t':(88,56,46,255),'D':(40,44,50,255),'M':(104,108,118,255),'K':(26,28,32,255),'k':(66,68,76,255),'B':(222,120,120,255),'n':(38,128,86,255),'D':(40,44,50,255),'M':(104,108,118,255),'K':(26,28,32,255),'k':(66,68,76,255),}
BODY=[
"..OJjWRWjJO..",
".OSJJWRWJJSO.",
".OSJJJRJJJSO.",
"..OJJJJJJJO..",
"..OPPPOPPPO..",
"..OOOO.OOOO..",
]
HAIRS={
'short':[
"....OOOOO....",
"...OHHhHHO...",
"..OHHhhHHHO..",
"..OHHHHHHHO..",
"..OHSHHSSHO..",
"..OSSSSSSSO..",
"..OSESSSESO..",
"..OBSSSSSBO..",
"...OOSSSOO...",
],
'side':[
"....OOOOO....",
"...OHHHHhO...",
"..OHHHHhhHO..",
"..OHHHHHHHO..",
"..OHHHHSSSO..",
"..OHSSSSSSO..",
"..OSESSSESO..",
"..OBSSSSSBO..",
"...OOSSSOO...",
],
'long':[
"....OOOOO....",
"...OHHhHHO...",
"..OHHhhHHHO..",
".OHHHHHHHHHO.",
".OHHSHHSSHHO.",
".OHSSSSSSSHO.",
".OHSESSSESHO.",
".OHBSSSSSBHO.",
".OHOOSSSOOHO.",
],
}
def draw(rows):
    w=max(len(r) for r in rows); im=Image.new('RGBA',(w,len(rows))); p=im.load()
    for y,r in enumerate(rows):
        for x,c in enumerate(r): p[x,y]=PAL[c]
    return im
out='/home/user/lobcorp-fan/assets/characters/employee_tiny/'
sprites={}
for k,h in HAIRS.items():
    im=draw(h+BODY); im.save(out+f'employee_{k}.png'); sprites[k]=im
# dark baton 3x9
bat=draw([".OOO.","OnDnO","OnDnO","OnDnO","OnDnO","OnDnO","OnDnO","OnDnO","OnDnO","OMMMO",".OKO.","OkKkO","OKkKO","OkKkO","OMMMO",".OOO."]); bat.save('/home/user/lobcorp-fan/assets/weapons/baton_tiny.png')
# preview: 3 hairs, flipped, held baton, two bob frames
bg=Image.new('RGBA',(130,24),(58,58,66,255))
x=2
for k in HAIRS:
    bg.alpha_composite(sprites[k],(x,4)); x+=16
bg.alpha_composite(sprites['short'].transpose(Image.FLIP_LEFT_RIGHT),(x,4)); x+=18
bg.alpha_composite(bat,(x+4,4))
bg.resize((bg.width*10,bg.height*10),Image.NEAREST).save('/home/user/lobcorp-fan/preview_employee_tiny.png')
print({k:v.size for k,v in sprites.items()})
