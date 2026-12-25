import sys
from PIL import Image
out,cols,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); im=[Image.open(f).convert('RGB') for f in sys.argv[4:]]
im=[a.resize((w,round(a.height*w/a.width))) for a in im]; h=max(a.height for a in im); rows=-(-len(im)//cols)
o=Image.new('RGB',(cols*w,rows*h))
for i,a in enumerate(im): o.paste(a,((i%cols)*w,(i//cols)*h))
o.save(out)
