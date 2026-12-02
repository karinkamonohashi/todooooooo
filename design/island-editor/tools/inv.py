import os, hashlib, sys, re
from PIL import Image
R=sys.argv[1]; TS=sys.argv[2]; OUT=sys.argv[3]
used={hashlib.md5(open(os.path.join(r,f),'rb').read()).hexdigest() for r,d,fs in os.walk(TS) for f in fs if f.endswith('.png')}
rows=[]
for pack in ['Tiny_Swords_Free_Pack/Tiny Swords (Free Pack)','Tiny_Swords/Tiny Swords (Update 010)']:
    base=os.path.join(R,pack)
    for d,_,fs in sorted(os.walk(base)):
        for f in sorted(fs):
            if not f.endswith('.png'): continue
            p=os.path.join(d,f); rel=os.path.relpath(p,base)
            w,h=Image.open(p).size
            fr=''
            if w>h and w%h==0: fr=f'{w//h}コマ（{h}×{h}）'
            elif h>w and h%w==0: fr=f'縦{h//w}コマ'
            elif w%64==0 and h%64==0 and (w>64 or h>64): fr='シート'
            inc='○' if hashlib.md5(open(p,'rb').read()).hexdigest() in used else ''
            rows.append(('Free Pack' if 'Free' in pack else '旧版 010', rel, f'{w}×{h}', fr, inc))
# 色ちがいはまとめる
def key(r):
    rel=r[1]
    for c in ['Black','Blue','Purple','Red','Yellow']: rel=rel.replace(c,'＊')
    return (r[0],rel)
groups={}
for r in rows: groups.setdefault(key(r),[]).append(r)
lines=['# Tiny Swords 全ファイル一覧（PNG）','','色ちがい（青・赤・黄・紫・黒）は1行にまとめた。「入」はエディタに入っている数／全部の数。','','| パック | ファイル | 大きさ | コマ | 入 |','|---|---|---|---|---|']
tot=inc=0
for (pk,rel),rs in groups.items():
    n=len(rs); i=sum(1 for r in rs if r[4]); tot+=n; inc+=i
    lines.append(f'| {pk} | {rel} | {rs[0][2]} | {rs[0][3]} | {i}/{n} |')
lines.insert(3,f'合計 {tot} ファイル中、エディタに入っているのは {inc} ファイル。')
open(OUT,'w').write('\n'.join(lines)+'\n')
print(tot,inc,len(groups))
