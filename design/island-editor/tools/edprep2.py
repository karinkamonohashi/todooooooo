import os, shutil, json, sys
from PIL import Image
A=sys.argv[1]; B=sys.argv[2]; O=sys.argv[3]
for f in os.listdir(O): os.remove(os.path.join(O,f))
cat=[]; files=set()
def cp(src, name):
    if name not in files: shutil.copy(src, os.path.join(O,name+'.png')); files.add(name)
    return name
def frames(src, fw, fh, row=0):
    im=Image.open(src).convert('RGBA'); W=im.size[0]; n=0
    for c in range(W//fw):
        if im.crop((c*fw,row*fh,c*fw+fw,row*fh+fh)).getbbox(): n=c+1
    return max(1,n)
def foot_of(src, fw, fh, row=0):
    im=Image.open(src).convert('RGBA'); bot=0; top=fh
    for c in range(max(1,im.size[0]//fw)):
        bb=im.crop((c*fw,row*fh,c*fw+fw,row*fh+fh)).getbbox()
        if bb: bot=max(bot,bb[3]); top=min(top,bb[1])
    return bot, top
def anim(src, name, fw, fh, fps=8, row=0, n=None):
    return {'src':cp(src,name),'n':n or frames(src,fw,fh,row),'fps':fps,'row':row}
def add(id, g, label, fw, fh, anims, kind='anim', d='idle', **kw):
    a=anims[d]; s=os.path.join(O,a['src']+'.png')
    foot,top=foot_of(s,fw,fh,a['row'])
    e={'id':id,'g':g,'label':label,'fw':fw,'fh':fh,'foot':kw.pop('foot',foot),'top':top,'kind':kind,'def':d,'anims':anims,'layer':'obj','pause':0}
    e.update(kw); cat.append(e)
T=A+'/Terrain/'
COL=['Blue','Red','Yellow','Purple','Black']; JP={'Blue':'青','Red':'赤','Yellow':'黄','Purple':'紫','Black':'黒'}
# ---- 建物（Free Pack 5色） ----
BN={'Castle':'城','House1':'家1','House2':'家2','House3':'家3','Tower':'塔','Barracks':'兵舎','Archery':'弓の訓練所','Monastery':'修道院'}
for c in COL:
    for f,l in BN.items():
        s=f'{A}/Buildings/{c} Buildings/{f}.png'; w,h=Image.open(s).size; n=f'b-{f.lower()}-{c.lower()}'
        add(n,'建物',f'{l}（{JP[c]}）',w,h,{'idle':anim(s,n,w,h)},kind='still',base=f'b-{f.lower()}',color=c.lower(),block=1,work='build')
# 旧版：建設中・壊れた、ゴブリンの建物
OB=B+'/Factions/'
for f,l in [('Castle','城'),('House','家'),('Tower','塔')]:
    for st,sl in [('Construction','建設中'),('Destroyed','こわれた')]:
        s=f'{OB}Knights/Buildings/{f}/{f}_{st}.png'; w,h=Image.open(s).size; n=f'b-{f.lower()}-{st.lower()}'
        if f=='Tower': h=h//2
        add(n,'建物',f'{l}（{sl}）',w,h,{'idle':anim(s,n,w,h,n=1)},kind='still',block=1,work='build')
for c in ['Blue','Red','Yellow','Purple']:
    s=f'{OB}Goblins/Buildings/Wood_Tower/Wood_Tower_{c}.png'; n=f'b-gtower-{c.lower()}'
    add(n,'建物',f'ゴブリンの塔（{JP[c]}）',256,192,{'idle':anim(s,n,256,192,fps=6)},base='b-gtower',color=c.lower(),block=1)
for f,l,fw in [('Wood_House/Goblin_House','ゴブリンの家',128),('Wood_House/Goblin_House_Destroyed','ゴブリンの家（こわれた）',128),('Wood_Tower/Wood_Tower_InConstruction','ゴブリンの塔（建設中）',256),('Wood_Tower/Wood_Tower_Destroyed','ゴブリンの塔（こわれた）',256)]:
    s=f'{OB}Goblins/Buildings/{f}.png'; n='b-g-'+f.split('/')[-1].lower().replace('_','-'); add(n,'建物',l,fw,192,{'idle':anim(s,n,fw,192)},kind='still',block=1)
for st,sl in [('Active','動いている'),('Inactive','止まっている'),('Destroyed','こわれた')]:
    s=f'{B}/Resources/Gold Mine/GoldMine_{st}.png'; n=f'goldmine-{st.lower()}'; add(n,'建物',f'金鉱（{sl}）',192,128,{'idle':anim(s,n,192,128)},kind='still',block=1,work='gold')
s=f'{B}/Terrain/Bridge/Bridge_All.png'; add('bridge','地面の物','橋（ぜんぶ）',192,256,{'idle':anim(s,'bridge',192,256)},kind='still',layer='ground')
# ---- 木・茂み・岩 ----
for i in (1,2,3,4):
    s=f'{T}Resources/Wood/Trees/Tree{i}.png'; h=Image.open(s).size[1]; add(f'tree{i}','木・草',f'木{i}',192,h,{'idle':anim(s,f'tree{i}',192,h,fps=6)},pause=2.5,work='tree')
    s=f'{T}Resources/Wood/Trees/Stump {i}.png'; add(f'stump{i}','木・草',f'切り株{i}',192,256,{'idle':anim(s,f'stump{i}',192,256)},kind='still',work='wood')
s=f'{B}/Resources/Trees/Tree.png'; add('tree-old','木・草','木（旧版）',192,192,{'idle':anim(s,'tree-old',192,192,fps=6,row=0),'chop':anim(s,'tree-old',192,192,fps=8,row=1),'stump':anim(s,'tree-old',192,192,row=2)},pause=2.5,work='tree')
for i in (1,2,3,4): s=f'{T}Decorations/Bushes/Bushe{i}.png'; add(f'bush{i}','木・草',f'茂み{i}',128,128,{'idle':anim(s,f'bush{i}',128,128,fps=6)},pause=3)
for i in (1,2,3,4): s=f'{T}Decorations/Rocks/Rock{i}.png'; add(f'rock{i}','岩・水',f'岩{i}',64,64,{'idle':anim(s,f'rock{i}',64,64)},kind='still',work='rock')
for i in (1,2,3,4): s=f'{T}Decorations/Rocks in the Water/Water Rocks_0{i}.png'; add(f'wrock{i}','岩・水',f'水の岩{i}',64,64,{'idle':anim(s,f'wrock{i}',64,64)},water=1)
for i in (1,2,3,4): s=f'{B}/Terrain/Water/Rocks/Rocks_0{i}.png'; add(f'wrockb{i}','岩・水',f'水の大岩{i}（旧版）',128,128,{'idle':anim(s,f'wrockb{i}',128,128)},water=1)
add('duck','岩・水','アヒル',32,32,{'idle':anim(f'{T}Decorations/Rubber Duck/Rubber duck.png','duck',32,32,fps=4)},pause=2,water=1)
for i in range(1,9): s=f'{T}Decorations/Clouds/Clouds_0{i}.png'; add(f'cloud{i}','空',f'雲{i}',576,256,{'idle':anim(s,f'cloud{i}',576,256)},kind='still',layer='sky')
# ---- 生き物 ----
M=f'{T}Resources/Meat/Sheep/'
sheep={'idle':anim(M+'Sheep_Idle.png','sheep',128,128,fps=6),'run':anim(M+'Sheep_Move.png','sheep-move',128,128,fps=8),'eat':anim(M+'Sheep_Grass.png','sheep-eat',128,128,fps=6)}
add('sheep','生き物','羊',128,128,sheep,kind='char',speed=14)
add('sheep-eat','生き物','羊（草を食べる）',128,128,sheep,kind='char',d='eat',speed=14)
H=f'{B}/Resources/Sheep/'
add('hsheep','生き物','はねる羊（旧版）',128,128,{'idle':anim(H+'HappySheep_Idle.png','hsheep',128,128,fps=6),'run':anim(H+'HappySheep_Bouncing.png','hsheep-bounce',128,128,fps=8),'bounce':anim(H+'HappySheep_Bouncing.png','hsheep-bounce',128,128,fps=8)},kind='char',speed=16)
# ---- 宝・道具・資源 ----
for i in range(1,7):
    G=f'{T}Resources/Gold/Gold Stones/Gold Stone {i}'
    add(f'gold{i}','宝・資源',f'金の石{i}',128,128,{'idle':anim(G+'.png',f'gold{i}',128,128),'shine':anim(G+'_Highlight.png',f'gold{i}-hl',128,128,fps=8)},d='shine',pause=4,work='gold')
GR=f'{T}Resources/Gold/Gold Resource/'
add('goldbag','宝・資源','金の袋',128,128,{'idle':anim(GR+'Gold_Resource.png','goldbag-still',128,128),'shine':anim(GR+'Gold_Resource_Highlight.png','goldbag',128,128,fps=8)},d='shine',pause=4)
add('wood','宝・資源','まき',64,64,{'idle':anim(f'{T}Resources/Wood/Wood Resource/Wood Resource.png','wood',64,64)},kind='still',work='wood')
add('meat','宝・資源','肉',64,64,{'idle':anim(f'{T}Resources/Meat/Meat Resource/Meat Resource.png','meat',64,64)},kind='still')
for i in range(1,5): add(f'tool{i}','宝・資源',f'道具{i}',64,64,{'idle':anim(f'{T}Resources/Tools/Tool_0{i}.png',f'tool{i}',64,64)},kind='still')
R=f'{B}/Resources/Resources/'
for k,l in [('G','金'),('M','肉'),('W','まき')]:
    add(f'res-{k.lower()}','宝・資源',f'{l}（ぽんっと出る・旧版）',128,128,{'idle':anim(R+f'{k}_Idle.png',f'res-{k.lower()}',128,128),'spawn':anim(R+f'{k}_Spawn.png',f'res-{k.lower()}-spawn',128,128,fps=10),'noshadow':anim(R+f'{k}_Idle_(NoShadow).png',f'res-{k.lower()}-ns',128,128)},d='spawn',pause=3)
# ---- 火・効果 ----
FX=A+'/Particle FX/'
for i in (1,2,3): add(f'fire{i}','火・効果',f'火{i}',64,64,{'idle':anim(f'{FX}Fire_0{i}.png',f'fire{i}',64,64,fps=10)})
add('fire-old','火・効果','火（旧版）',128,128,{'idle':anim(f'{B}/Effects/Fire/Fire.png','fire-old',128,128,fps=10)})
for f,l,fw,fps in [('Dust_01','砂ぼこり1',64,10),('Dust_02','砂ぼこり2',64,10),('Explosion_01','爆発1',192,12),('Explosion_02','爆発2',192,12),('Water Splash','水しぶき',192,12)]:
    n='fx-'+f.lower().replace(' ','-').replace('_','-'); add(n,'火・効果',l,fw,fw,{'idle':anim(FX+f+'.png',n,fw,fw,fps=fps)},kind='fx',pause=2)
add('fx-explosion-old','火・効果','爆発（旧版）',192,192,{'idle':anim(f'{B}/Effects/Explosion/Explosions.png','fx-explosion-old',192,192,fps=12)},kind='fx',pause=2)
add('dynamite','火・効果','ダイナマイト（旧版）',64,64,{'idle':anim(f'{OB}Goblins/Troops/TNT/Dynamite/Dynamite.png','dynamite',64,64,fps=10)})
add('arrow','火・効果','矢',64,64,{'idle':anim(f'{A}/Units/Blue Units/Archer/Arrow.png','arrow',64,64)},kind='still')
# ---- 人（Free Pack 5色・動きをセットで） ----
for c in COL:
    cl=c.lower(); U=f'{A}/Units/{c} Units/'
    P=U+'Pawn/'
    an={'idle':anim(P+'Pawn_Idle.png',f'pawn-idle-{cl}',192,192),'run':anim(P+'Pawn_Run.png',f'pawn-run-{cl}',192,192,fps=10)}
    for t in ['Axe','Gold','Hammer','Knife','Meat','Pickaxe','Wood']:
        an['idle_'+t.lower()]=anim(P+f'Pawn_Idle {t}.png',f'pawn-idle-{t.lower()}-{cl}',192,192)
        an['run_'+t.lower()]=anim(P+f'Pawn_Run {t}.png',f'pawn-run-{t.lower()}-{cl}',192,192,fps=10)
    for t in ['Axe','Hammer','Knife','Pickaxe']: an['work_'+t.lower()]=anim(P+f'Pawn_Interact {t}.png',f'pawn-work-{t.lower()}-{cl}',192,192,fps=10)
    add(f'u-pawn-{cl}','人',f'村人（{JP[c]}）',192,192,an,kind='char',base='u-pawn',color=cl,speed=26,worker=1)
    W=U+'Warrior/'
    add(f'u-warrior-{cl}','人',f'戦士（{JP[c]}）',192,192,{'idle':anim(W+'Warrior_Idle.png',f'warrior-idle-{cl}',192,192),'run':anim(W+'Warrior_Run.png',f'warrior-run-{cl}',192,192,fps=10),'attack1':anim(W+'Warrior_Attack1.png',f'warrior-attack1-{cl}',192,192,fps=10),'attack2':anim(W+'Warrior_Attack2.png',f'warrior-attack2-{cl}',192,192,fps=10),'guard':anim(W+'Warrior_Guard.png',f'warrior-guard-{cl}',192,192)},kind='char',base='u-warrior',color=cl,speed=26)
    Ar=U+'Archer/'
    add(f'u-archer-{cl}','人',f'弓使い（{JP[c]}）',192,192,{'idle':anim(Ar+'Archer_Idle.png',f'archer-idle-{cl}',192,192),'run':anim(Ar+'Archer_Run.png',f'archer-run-{cl}',192,192,fps=10),'shoot':anim(Ar+'Archer_Shoot.png',f'archer-shoot-{cl}',192,192,fps=10)},kind='char',base='u-archer',color=cl,speed=26)
    Mk=U+'Monk/'
    add(f'u-monk-{cl}','人',f'修道士（{JP[c]}）',192,192,{'idle':anim(Mk+'Idle.png',f'monk-idle-{cl}',192,192),'run':anim(Mk+'Run.png',f'monk-run-{cl}',192,192,fps=10),'heal':anim(Mk+'Heal.png',f'monk-heal-{cl}',192,192,fps=10)},kind='char',base='u-monk',color=cl,speed=22,fx={'heal':cp(Mk+'Heal_Effect.png',f'monk-healfx-{cl}')})
    L=U+'Lancer/'
    la={'idle':anim(L+'Lancer_Idle.png',f'lancer-idle-{cl}',320,320),'run':anim(L+'Lancer_Run.png',f'lancer-run-{cl}',320,320,fps=10)}
    for d in ['Right','Up','Down','UpRight','DownRight']:
        la['attack_'+d.lower()]=anim(L+f'Lancer_{d}_Attack.png',f'lancer-atk-{d.lower()}-{cl}',320,320,fps=10)
        la['guard_'+d.lower()]=anim(L+f'Lancer_{d}_Defence.png',f'lancer-def-{d.lower()}-{cl}',320,320,fps=10)
    add(f'u-lancer-{cl}','人',f'槍兵（{JP[c]}）',320,320,la,kind='char',base='u-lancer',color=cl,speed=26)
# ---- ゴブリン（旧版・4色・1枚に動きが行ごと） ----
for c in ['Blue','Red','Yellow','Purple']:
    cl=c.lower(); G=f'{OB}Goblins/Troops/'
    s=G+f'Torch/{c}/Torch_{c}.png'; n=f'gob-torch-{cl}'
    add(n,'ゴブリン',f'たいまつゴブリン（{JP[c]}）',192,192,{'idle':anim(s,n,192,192,row=0),'run':anim(s,n,192,192,fps=10,row=1),'attack_right':anim(s,n,192,192,fps=10,row=2),'attack_down':anim(s,n,192,192,fps=10,row=3),'attack_up':anim(s,n,192,192,fps=10,row=4)},kind='char',base='gob-torch',color=cl,speed=24)
    s=G+f'TNT/{c}/TNT_{c}.png'; n=f'gob-tnt-{cl}'
    add(n,'ゴブリン',f'ダイナマイトゴブリン（{JP[c]}）',192,192,{'idle':anim(s,n,192,192,row=0),'run':anim(s,n,192,192,fps=10,row=1),'throw':anim(s,n,192,192,fps=10,row=2)},kind='char',base='gob-tnt',color=cl,speed=24)
    s=G+f'Barrel/{c}/Barrel_{c}.png'; n=f'gob-barrel-{cl}'
    add(n,'ゴブリン',f'たるゴブリン（{JP[c]}）',128,128,{'idle':anim(s,n,128,128,row=0),'peek':anim(s,n,128,128,fps=8,row=1),'hide':anim(s,n,128,128,row=2),'run':anim(s,n,128,128,fps=10,row=3),'boom':anim(s,n,128,128,fps=8,row=4),'boom2':anim(s,n,128,128,fps=8,row=5)},kind='char',base='gob-barrel',color=cl,speed=20)
s=f'{OB}Knights/Troops/Dead/Dead.png'
add('dead','ゴブリン','たおれた（旧版）',128,128,{'idle':anim(s,'dead',128,128,fps=8,row=0),'fade':anim(s,'dead',128,128,fps=8,row=1)},pause=3)
# ---- 旧版の騎士（建物・人、4色） ----
for c in ['Blue','Red','Yellow','Purple']:
    cl=c.lower(); K=f'{OB}Knights/'
    for f,l in [('Castle','城'),('House','家'),('Tower','塔')]:
        s=f'{K}Buildings/{f}/{f}_{c}.png'; w,h=Image.open(s).size
        if f=='Tower': h=h//2
        add(f'ob-{f.lower()}-{cl}','建物',f'{l}（旧版・{JP[c]}）',w,h,{'idle':anim(s,f'ob-{f.lower()}-{cl}',w,h,n=1)},kind='still',base=f'ob-{f.lower()}',color=cl,block=1,work='build')
    nm={'Pawn':('村人',['idle','run','work_hammer','work_axe','idle_carry','run_carry']),'Warrior':('戦士',['idle','run','attack_right','attack_right2','attack_down','attack_down2','attack_up','attack_up2']),'Archer':('弓使い',['idle','run','shoot_up','shoot_upright','shoot_right','shoot_downright','shoot_down'])}
    for k,(l,rows) in nm.items():
        fn='Archer_Purlple' if (k=='Archer' and c=='Purple') else f'{k}_{c}'
        s=f'{K}Troops/{k}/{c}/{fn}.png'; n=f'ou-{k.lower()}-{cl}'
        add(n,'人（旧版）',f'{l}（旧版・{JP[c]}）',192,192,{r:anim(s,n,192,192,fps=8 if r=='idle' else 10,row=i) for i,r in enumerate(rows)},kind='char',base=f'ou-{k.lower()}',color=cl,speed=26,worker=1 if k=='Pawn' else None)
s=f'{OB}Knights/Troops/Archer/Arrow/Arrow.png'; add('arrow-old','火・効果','矢（旧版）',64,64,{'idle':anim(s,'arrow-old',64,64,row=0),'stuck':anim(s,'arrow-old',64,64,row=1)},kind='still')
# ---- 飾り（旧版） ----
DJ={1:'きのこ小',2:'きのこ中',3:'きのこ大',4:'石小',5:'石中',6:'石大',7:'草むら小',8:'草むら中',9:'草むら大',10:'芽',11:'草',12:'かぼちゃ小',13:'かぼちゃ',14:'骨',15:'骨小',16:'がいこつの看板',17:'道しるべ',18:'かかし'}
for i,l in DJ.items():
    s=f'{B}/Deco/{i:02d}.png'; w,h=Image.open(s).size; add(f'deco{i}','飾り',l,w,h,{'idle':anim(s,f'deco{i}',w,h)},kind='still',work='rock' if i in (4,5,6) else None)
# ---- 地面 ----
for i in range(1,6): cp(f'{T}Tileset/Tilemap_color{i}.png',f'tilemap{i}')
cp(f'{T}Tileset/Water Foam.png','foam'); cp(f'{T}Tileset/Shadow.png','shadow')
for e in cat:
    for k in [k for k,v in e.items() if v is None]: del e[k]
json.dump(cat,open(os.path.join(O,'catalog.json'),'w'),ensure_ascii=False,separators=(',',':'))
na=sum(len(e['anims']) for e in cat)
print(len(cat),'items',na,'anims',len(files),'pngs')
