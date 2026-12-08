from PIL import Image, ImageDraw, ImageFont
import glob, os, re, json

root = r'D:\Code\封面\cover-studio'
data = {x['id']: x for x in json.load(open(os.path.join(root, 'content', 'review-1610.json'), encoding='utf-8'))}
files = sorted(glob.glob(os.path.join(root, 'out', 'review-1610', '*.png')))
order = []
for f in files:
    n = os.path.basename(f)
    m = re.match(r'(press|swiss)-(\d+)-', n)
    if m: order.append((0 if m.group(1)=='press' else 1, int(m.group(2)), f))
order.sort()
files = [x[2] for x in order]

cols, rows = 5, 2
tw, th = 300, 188
gap = 20
margin = 26
label_h = 36
W = margin*2 + cols*tw + (cols-1)*gap
H = margin*2 + rows*(th+label_h) + (rows-1)*gap + 48
sheet = Image.new('RGB', (W,H), '#111318')
d = ImageDraw.Draw(sheet)
try:
    font = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 13)
    titlef = ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc', 24)
except Exception:
    font = ImageFont.load_default(); titlef = font
d.text((margin, 10), 'cover-studio · 16:10 审核稿 · press / swiss 各 5 张', font=titlef, fill='#ffffff')
for i,f in enumerate(files):
    r,c = divmod(i, cols)
    x = margin + c*(tw+gap)
    y = 48 + r*(th+label_h+gap)
    im = Image.open(f).convert('RGB')
    im.thumbnail((tw,th), Image.LANCZOS)
    canvas = Image.new('RGB',(tw,th),'#22252c')
    canvas.paste(im, ((tw-im.width)//2,(th-im.height)//2))
    sheet.paste(canvas,(x,y))
    key = os.path.splitext(os.path.basename(f))[0]
    key = re.sub(r'_1610$', '', key)
    item = data.get(key, {})
    if item.get('layout') == 'press':
        label = 'press · ' + ' / '.join(item.get('titleLines', []))
    else:
        label = 'swiss · ' + item.get('brand','') + ' / ' + item.get('product','')
    d.text((x, y+th+7), label, font=font, fill='#cfd6e4')
out = os.path.join(root, 'out', 'review-1610', '_contact-sheet-1610.png')
sheet.save(out, quality=92)
print(out, sheet.size)
