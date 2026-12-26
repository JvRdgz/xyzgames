"""Deterministic XYZ Games social images; runs only inside the image (Pillow)."""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageFilter, ImageEnhance

spec = json.loads(Path(sys.argv[1]).read_text())
out = Path(spec['output'])
Image.MAX_IMAGE_PIXELS = 30_000_000
font_path = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
bold_path = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def font(size, bold=False): return ImageFont.truetype(bold_path if bold else font_path, size)
def wrap(draw, text, f, width):
    words = text.split(); lines = []; line = ''
    for word in words:
        next_line = (line + ' ' + word).strip()
        if draw.textbbox((0,0), next_line, font=f)[2] > width and line:
            lines.append(line); line = word
        else: line = next_line
    if line: lines.append(line)
    return lines
def cover_image(width,height,portrait):
    cover=Image.open(spec['image']); cover.load(); cover=ImageOps.exif_transpose(cover).convert('RGB')
    # The complete cover stays visible; its blurred artwork fills the canvas.
    background=ImageOps.fit(cover,(width,height),method=Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(28))
    canvas=ImageEnhance.Brightness(background).enhance(0.35)
    max_w,max_h=(int(width*.78),int(height*.68)) if portrait else (int(width*.70),int(height*.84))
    ratio=min(max_w/cover.width,max_h/cover.height)
    art=cover.resize((int(cover.width*ratio),int(cover.height*ratio)),Image.Resampling.LANCZOS)
    x,y=(width-art.width)//2,(height-art.height)//2
    shadow=Image.new('RGBA',(width,height)); sd=ImageDraw.Draw(shadow)
    sd.rounded_rectangle((x-18,y-18,x+art.width+18,y+art.height+18),radius=18,fill=(0,0,0,180))
    canvas=Image.alpha_composite(canvas.convert('RGBA'),shadow.filter(ImageFilter.GaussianBlur(18))).convert('RGB')
    canvas.paste(art,(x,y)); d=ImageDraw.Draw(canvas)
    # One brand mark, outside the cover; no second typographic game cover.
    f=font(30 if portrait else 24,True); label='XYZ Games'; box=d.textbbox((0,0),label,font=f); bw=box[2]+38; bh=58 if portrait else 48
    bx,by=width-bw-45,235 if portrait else 30
    d.rounded_rectangle((bx,by,bx+bw,by+bh),radius=13,fill='#C6F36A');d.text((bx+19,by+10),label,font=f,fill='#10151D')
    kind={'demo':'BROWSER DEMO','adaptation':'BROWSER ADAPTATION'}.get(spec.get('variant'),'BROWSER EDITION')
    d.text((45,by+12),kind,font=font(22 if portrait else 20,True),fill='#F1F4F8')
    footer='Play on XYZ Games';ff=font(30 if portrait else 22,True);bounds=d.textbbox((0,0),footer,font=ff)
    d.text(((width-(bounds[2]-bounds[0]))//2, height-235 if portrait else height-40),footer,font=ff,fill='#F1F4F8')
    return canvas

def image(width, height, portrait):
    if spec.get('style')=='game-cover' and spec.get('image'): return cover_image(width,height,portrait)
    canvas = Image.new('RGB', (width,height), '#10151D'); d = ImageDraw.Draw(canvas)
    d.rounded_rectangle((width-350,45,width-45,125),radius=18,fill='#C6F36A')
    d.text((width-325,62),'XYZ Games',font=font(39,True),fill='#10151D')
    d.text((60,180 if portrait else 165),spec.get('headline','NOW ON XYZ GAMES'),font=font(29,True),fill='#C6F36A')
    f=font(64 if portrait else 47,True)
    lines=wrap(d,spec['title'],f,width-120)
    if len(lines)>4: f=font(45,True); lines=wrap(d,spec['title'],f,width-120)
    y=245 if portrait else 220
    for line in lines:
        d.text((60,y),line,font=f,fill='#F1F4F8'); y += f.size+18
    top=max(620,y+40) if portrait else max(365,y+20)
    bottom=1530 if portrait else 525
    if spec.get('image'):
        art=Image.open(spec['image']); art.load(); art=art.convert('RGBA')
        art.thumbnail((width-160,max(80,bottom-top)),Image.Resampling.LANCZOS)
        d.rounded_rectangle((60,top,width-60,bottom+20),radius=22,fill='#F1F4F8')
        canvas.paste(art,((width-art.width)//2,top+(bottom-top-art.height)//2),art)
    else:
        d.rounded_rectangle((60,top,width-60,bottom),radius=22,fill='#1A2330')
        # Original title artwork when no specific logo is available. Fill the
        # cover panel deliberately rather than leaving an empty image slot.
        if portrait:
            for gy in range(top+140,bottom-40,85):
                d.line((90,gy,width-90,gy),fill='#24313E',width=2)
        label_font=font(28 if portrait else 20,True)
        d.text((90,top+35 if portrait else top+12),spec.get('subtitle','BROWSER EDITION'),font=label_font,fill='#C6F36A')
        size=180 if portrait else 68
        cover_font=font(size,True)
        cover_lines=wrap(d,spec['title'].upper(),cover_font,width-220)
        available=bottom-top-(180 if portrait else 55)
        while len(cover_lines)*(cover_font.size+18)>available and size>25:
            size-=5; cover_font=font(size,True)
            cover_lines=wrap(d,spec['title'].upper(),cover_font,width-220)
        block_height=len(cover_lines)*(cover_font.size+18)
        cover_y=top+(bottom-top-block_height)//2+(30 if portrait else 20)
        for line in cover_lines:
            box=d.textbbox((0,0),line,font=cover_font)
            d.text(((width-(box[2]-box[0]))//2,cover_y),line,font=cover_font,fill='#F1F4F8')
            cover_y+=cover_font.size+18
    y=height-220 if portrait else height-110
    d.text((60,y),'Play in your browser in one click',font=font(37 if portrait else 29,True),fill='#F1F4F8')
    d.text((60,y+70 if portrait else y+45),'xyzgamesonline.com',font=font(32 if portrait else 26),fill='#BAC4D0')
    return canvas
image(1080,1920,True).save(out/'portrait.jpg',quality=94)
image(1200,675,False).save(out/'landscape.jpg',quality=94)
