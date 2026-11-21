# ホームの絵の差し替え方

ホームの背景と家具は、絵（画像ファイル）に差し替えられます。
絵がないものは、これまでどおりアプリが描いた絵で表示されます。

## 方法1：アプリの設定から選ぶ（自分の端末だけ）

「設定」→「ホームの背景画像」→「画像を選ぶ」。
画像はブラウザの中だけに保存され、GitHub にもどこにも送られません。
ネットで拾った絵を、自分だけで試しに使うときはこちらにしてください。

## 方法2：このフォルダに入れる（アプリに同梱）

1. 画像をこのフォルダに置く（例：`field.jpg`、`house.jpg`、`items/h_lantern.png`）
2. `manifest.json` に書く

```json
{
  "field": "field.jpg",
  "house": "house.jpg",
  "items": {
    "h_lantern": "items/h_lantern.png",
    "f_tent": "items/f_tent.png"
  }
}
```

**注意**：GitHub に上げると誰でも見られる状態になります。人が描いた絵（特に ©表記のある絵）は勝手に入れられません。
自分で描いた絵、自分で AI 生成した絵、利用OKの素材だけにしてください。

## 絵の決まりごと

- 背景：横長（2.4:1 くらい、例 2400×1000）。人やキャラは入れない
- 草原：画面の下のまん中に、巻物を置く「土の地面」があると自然
- 家：**家具のない空っぽの部屋**（家具はあとから買って置くため）。床のまん中が空いていること
- 家具・飾り：1つずつ、**背景が透明な PNG**。正面〜やや上から見た角度で、背景と同じ絵柄にそろえる
- 朝・夕方・夜の色はアプリが自動で重ねるので、昼の絵を1枚用意すればOK

## AI で絵を作るときの指示文（例）

絵柄をそろえるため、すべての指示に同じ「絵柄の指定」を付けてください。

**絵柄の指定（共通）**
> Japanese anime background art, hand-painted look, soft natural light, rich detail, calm and warm atmosphere, no people, no text

**草原**
> Vast green grassland on a high plateau, distant blue mountains, big white cumulus clouds in a bright blue sky, small wildflowers in the foreground, a patch of bare dirt at the bottom center, wide panoramic 2.4:1

**冒険者の家（空っぽ）**
> Interior of an empty wooden cabin of a fantasy adventurer, log walls, wooden plank floor, one small window with daylight, wooden ceiling beams, completely empty room with no furniture, open floor space in the center, front view, wide panoramic 2.4:1

**家具（1つずつ、背景透明）**
> (家具の名前), single object, front view, isolated on transparent background, fantasy RPG item

家具のファイル名（`items/〇〇.png`）：

| 名前 | ファイル名 | 名前 | ファイル名 |
| --- | --- | --- | --- |
| 吊りランタン | h_lantern | 野の花 | f_flowers |
| 毛皮の敷物 | h_rug | 道しるべの看板 | f_sign |
| 木の机と椅子 | h_desk | 若木 | f_tree |
| 植木鉢 | h_plant | 焚き火 | f_fire |
| 本棚 | h_shelf | 旅のテント | f_tent |
| 剣と盾の壁飾り | h_weapon | ひつじ | f_sheep |
| 暖炉 | h_fire | 風車 | f_mill |
| 宝箱 | h_chest | 光る祠 | f_shrine |
| ねこ | h_cat | | |
