import json,sys
from pathlib import Path
from PIL import Image,ImageDraw,ImageFilter
root=Path(__file__).resolve().parents[1]
out=root/'frontend/public/elements'
out.mkdir(parents=True,exist_ok=True)
manifest={}
items=[('Blank Wedding','arch-sunset'),('The Station','station-dawn'),('Traditional Indian Arch','marigold-arch'),('Watercolor','garland-left'),('Wedding Template','invite-umbrella'),('_ (1)','lantern-hall'),('_ (3)','vignette'),('_ (5)','strands'),('_ (6)','garland-right'),('_ (7)','couple'),('_ (8)','lanterns'),('anywhere','bulbs'),('meerut','station-fog'),('Η','garden-party'),('К','vines-top')]
for prefix,key in items:
    file=next(p for p in Path(sys.argv[1]).glob('*.jpeg') if p.name.casefold().startswith(prefix.casefold()) or (key=='garden-party' and 'Π' in p.name) or (key=='vines-top' and 'весіл' in p.name))
    im=Image.open(file).convert('RGBA')
    if key=='vines-top': im=im.crop((0,0,im.width,int(im.height*.38)))
    cut=key not in ['arch-sunset','station-dawn','invite-umbrella','lantern-hall','station-fog','garden-party']
    if cut:
        w,h=im.size
        for x,y in [(0,0),(w-1,0),(0,h-1),(w-1,h-1),(w//2,0),(w//2,h-1),(0,h//2),(w-1,h//2)]:
            if min(im.getpixel((x,y))[:3])>210: ImageDraw.floodfill(im,(x,y),(0,0,0,0),thresh=12 if key=='couple' else 24)
        im.putalpha(im.getchannel('A').filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.6)))
        box=im.getbbox()
        if box: im=im.crop((max(0,box[0]-8),max(0,box[1]-8),min(w,box[2]+8),min(h,box[3]+8)))
    else: im=im.convert('RGB')
    im.save(out/(key+'.webp'),quality=88 if cut else 82)
    manifest[key]=dict(src='/elements/'+key+'.webp',w=im.width,h=im.height,blend='normal')
(root/'frontend/src/elements.manifest.js').write_text('export default '+json.dumps(manifest,indent=2)+'\n')
