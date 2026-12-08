from PIL import Image, ImageDraw, ImageFont
import glob, os, re, json

root = r'D:\Code\封面\cover-studio'
data = {x['id']: x for x in json.load(open(os.path.join(root, 'content', 'review-20.json'), encoding='utf-8'))}
bgcn = {
    '06-artnouveau':'06 新艺术运动','09-memphis':'09 孟菲斯','14-neumorphism':'14 新拟态',
    '16-flat':'16 扁平化','17-skeuomorphism':'17 拟物化','18-material':'18 Material',
    '25-nordic':'25 北欧极简','26-editorial':'26 杂志编辑','28-mono':'28 单色','29-grid':'29 网格'
}
files = sorted(glob.glob(os.path.join(root, 'out', 'review', '*.png')))
order = []
for f in files:
    n = os.path.basename(f)
    m = re.match(r'(press|swiss)-(\d+)-', n)
    if m: order.append((0 if m.group(1)=='press' else 1, int(m.group(2)), f))
order.sort()
files = [x[2] for x in order]

cols, rows = 4, 5
tw, th = 480, 270
gap = 18
margin = 28
label_h = 38
W = margin*2 + cols*tw + (cols-1)*gap
H = margin*2 + rows*(th+label_h) + (rows-1)*gap + 56
sheet = Image.new('RGB', (W,H), '#111318')
d = ImageDraw.Draw(sheet)
try:
    font = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 15)
    titlef = ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc', 26)
except Exception:
    font = ImageFont.load_default(); titlef = font
d.text((margin, 14), 'cover-studio · 20 张审核稿  /  press 报头版 10 + swiss 极简版 10', font=titlef, fill='#ffffff')
for i,f in enumerate(files):
    r,c = divmod(i, cols)
    x = margin + c*(tw+gap)
    y = 64 + r*(th+label_h+gap)
    im = Image.open(f).convert('RGB')
    im.thumbnail((tw,th), Image.LANCZOS)
    canvas = Image.new('RGB',(tw,th),'#22252c')
    canvas.paste(im, ((tw-im.width)//2,(th-im.height)//2))
    sheet.paste(canvas,(x,y))
    key = os.path.splitext(os.path.basename(f))[0]
    item = data.get(key, {})
    if item.get('layout') == 'press':
        label = f"press · {bgcn.get(item.get('bg'),'')} · {' / '.join(item.get('titleLines',[]))}"
    else:
        label = f"swiss · {bgcn.get(item.get('bg'),'')} · {item.get('brand','')} / {item.get('product','')}"
    d.text((x, y+th+8), label, font=font, fill='#cfd6e4')
out = os.path.join(root, 'out', 'review', '_contact-sheet.png')
sheet.save(out, quality=92)
print(out, sheet.size)
