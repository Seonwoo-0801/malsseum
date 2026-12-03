# make-icons.js가 그린 1024 크기 원본을 앱에서 쓰는 크기로 줄인다.
# 실행: python3 icon/resize.py  (원본 폴더에서. icon/png/<앱>/ 에 저장)
import os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))

for app in ('hanjeol', 'haru'):
    out = os.path.join(HERE, 'png', app)
    plain = Image.open(os.path.join(out, 'icon-1024.png')).convert('RGB')
    maskable = Image.open(os.path.join(out, 'icon-maskable-1024.png')).convert('RGB')
    for name, image, size in [
        ('apple-touch-icon.png', plain, 180),   # 아이폰 홈 화면 아이콘
        ('icon-192.png', plain, 192),
        ('icon-512.png', plain, 512),
        ('icon-maskable-512.png', maskable, 512),
    ]:
        resized = image.resize((size, size), Image.LANCZOS)
        path = os.path.join(out, name)
        resized.save(path, optimize=True)
        print(app, name, resized.size, os.path.getsize(path), 'bytes')
