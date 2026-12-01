import sys
from PIL import Image, ImageDraw, ImageFont
kind, target = sys.argv[1:3]
w,h=(1080,1920) if kind=='finance' else (1600,900)
im=Image.new('RGB',(w,h),'#07111c');d=ImageDraw.Draw(im)
d.ellipse((int(w*.08),int(h*.15),int(w*.95),int(h*.8)),fill='#173249')
gold,cyan,mint='#ffc861','#70e8ff','#9ae4c9'
if kind=='finance':
    d.ellipse((250,480,390,620),outline=gold,width=13)
    d.line([(320,635),(320,950),(240,1130)],fill=gold,width=25)
    d.line([(320,950),(420,1130)],fill=gold,width=25)
    d.line([(320,740),(530,850)],fill=gold,width=25)
    d.rounded_rectangle((610,610,880,1000),radius=55,fill='#163839',outline=mint,width=13)
    for x in [665,745,825]:d.ellipse((x-26,910-26,x+26,910+26),fill=gold)
else:
    heading=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',70)
    d.text((130,35),'Riyaziyyat · Dərs 1',font=heading,fill='white')
    for x in [300,550]:
        d.rounded_rectangle((x,140,x+145,730),radius=25,fill=gold)
        for i in range(1,10):d.line((x,140+i*59,x+145,140+i*59),fill='#173249',width=4)
    for x,y in [(980,300),(1200,300),(980,500)]:d.ellipse((x-60,y-60,x+60,y+60),fill=cyan)
    font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',120)
    d.text((1000,630),'23',font=font,fill='white')
im.save(target,quality=95)
