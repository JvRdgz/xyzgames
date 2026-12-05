"""Deterministic XYZ Games social images; runs only inside the image (Pillow)."""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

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
def image(width, height, portrait):
    canvas = Image.new('RGB', (width,height), '#10151D'); d = ImageDraw.Draw(canvas)
    d.rounded_rectangle((width-350,45,width-45,125),radius=18,fill='#C6F36A')
    d.text((width-325,62),'XYZ Games',font=font(39,True),fill='#10151D')
    d.text((60,180 if portrait else 165),'NOW ON XYZ GAMES',font=font(29,True),fill='#C6F36A')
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
        d.text((90,top+40),'BROWSER EDITION',font=font(35,True),fill='#C6F36A')
    y=height-220 if portrait else height-110
    d.text((60,y),'Play in your browser in one click',font=font(37 if portrait else 29,True),fill='#F1F4F8')
    d.text((60,y+70 if portrait else y+45),'xyzgamesonline.com',font=font(32 if portrait else 26),fill='#BAC4D0')
    return canvas
image(1080,1920,True).save(out/'portrait.jpg',quality=94)
image(1200,675,False).save(out/'landscape.jpg',quality=94)
