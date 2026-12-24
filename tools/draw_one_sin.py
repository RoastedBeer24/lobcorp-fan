# Hand-drawn tiny sprites for One Sin and Hundreds of Good Deeds + Penitence E.G.O (original fan art, no official assets used)
from PIL import Image
PAL={'.':(0,0,0,0),'O':(24,24,36,255),
'c':(78,92,150,255),'C':(48,58,104,255),'d':(30,36,70,255),          # navy cross
'K':(234,228,214,255),'k':(188,178,166,255),'E':(44,30,36,255),     # skull
'T':(132,48,36,255),'t':(84,28,24,255),                              # thorns
'h':(44,44,52,255),'H':(70,70,80,255),                               # handle
'S':(242,204,176,255),'W':(238,238,242,255),'J':(42,52,96,255),'j':(66,80,132,255),
'P':(36,42,82,255),'A':(124,42,40,255),'a':(160,62,54,255),'B':(222,120,120,255)}
def draw(rows):
    w=max(len(r) for r in rows); im=Image.new('RGBA',(w,len(rows))); p=im.load()
    for y,r in enumerate(rows):
        for x,ch in enumerate(r): p[x,y]=PAL[ch]
    return im
ONE_SIN=[
"........OOOOO........",
"........OcCdO........",
"........OcCdO........",
"........OcCdO........",
".......OOKKKOO.......",
"......OKKKKKKKO......",
"OOOOOOTtTKTtTtTOOOOOO",
"OcCCCCOKKKKKKKOCCCCdO",
"OcCCCCOKEEKEEKOCCCCdO",
"OcCCCCOKEEKEEKOCCCCdO",
"OOOOOOOkKKOKKkOOOOOOO",
"........OkKkO........",
"........OKOKO........",
"........OcCdO........",
"........OcCdO........",
"........OcCdO........",
"........OcCdO........",
"........OcCdO........",
"........OcCdO........",
"........OOOOO........",
]
WEAPON=[
"..OOO..",
"..OcO..",
"OOOTOOO",
"OcKKKdO",
"OcEKEdO",
"OOKkKOO",
"..OcO..",
"..OdO..",
"..OOO..",
"..OHO..",
"..OhO..",
"..OhO..",
"..OhO..",
"..OhO..",
"..OhO..",
"..OhO..",
"..OHO..",
"..OOO..",
]
HAIR=[
"....OOOOO....",
"...OHHhHHO...".replace('H','x').replace('h','y'),
]
EMP_HEAD=[
"....OOOOO....",
"...OxxyxxO...",
"..OxxyyxxxO..",
"..OxxxxxxxO..",
"..OxSxxSSxO..",
"..OSSSSSSSO..",
"..OSESSSESO..",
"..OBSSSSSBO..",
"...OOSSSOO...",
]
SUIT_BODY=[
"..OAjWWWjAO..",
".OSAaJWJaASO.",
".OSJAAJAAJSO.",
"..OJAAJAAJO..",
"..OPPPOPPPO..",
"..OOOO.OOOO..",
]
GIFT=[  # thorn crown overlay, same canvas as employee (13x15)
"...t..t..t...",
"..TtTtTtTtT..",
]
PAL['x']=(66,48,44,255); PAL['y']=(98,74,64,255)
out='/home/user/lobcorp-fan/assets/'
one=draw(ONE_SIN); one.save(out+'abnormalities/one_sin/one_sin.png')
wep=draw(WEAPON); wep.save(out+'ego/penitence/penitence_weapon.png')
suit=draw(EMP_HEAD+SUIT_BODY); suit.save(out+'ego/penitence/employee_penitence_suit.png')
gift=Image.new('RGBA',(13,15)); gift.alpha_composite(draw(GIFT),(0,1)); gift.save(out+'ego/penitence/penitence_gift_overlay.png')
# preview
base=Image.open(out+'characters/employee_tiny/employee_short.png').convert('RGBA')
bg=Image.new('RGBA',(104,26),(58,58,66,255))
bg.alpha_composite(one,(2,3))
bg.alpha_composite(wep,(30,4))
bg.alpha_composite(suit,(43,7))
e=base.copy(); e.alpha_composite(gift); bg.alpha_composite(e,(61,7))
s2=suit.copy(); s2.alpha_composite(gift); bg.alpha_composite(s2,(77,7)); bg.alpha_composite(wep,(92,4))
bg.resize((bg.width*8,bg.height*8),Image.NEAREST).save('/home/user/lobcorp-fan/preview_one_sin.png')
print(one.size,wep.size,suit.size)
