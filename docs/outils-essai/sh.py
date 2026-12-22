from PIL import Image
import sys
out,w,h,*fs=sys.argv[1:]; w=int(w);h=int(h); ims=[]
for f in fs:
    i=Image.open(f); i=i.resize((w,int(i.height*w/i.width))); ims.append(i.crop((0,0,w,min(i.height,h))))
s=Image.new('RGB',(sum(i.width+12 for i in ims),max(i.height for i in ims)),(255,0,90)); x=0
for i in ims: s.paste(i,(x,0)); x+=i.width+12
s.save(out,quality=86)
