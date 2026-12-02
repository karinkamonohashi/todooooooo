# 島づくりエディタ（Tiny Swords）

PC向けの配置エディタ。地面をぬる（ふち・角・崖・波の泡は自動）、物を置く・動かす、役割（今日のクエスト・休む場所・相棒・宝箱・地図）をつける、お試しで動きを確認、保存、Claudeへ送る。
`ts/` は Tiny Swords（Free Pack と Update 010 の飾り）を整理したもの。`ts/catalog.json` にコマの大きさ・速さ・止まる時間などの設定（scratchpad の edprep.py で生成）。
送られてくるデータ：{name,w,h,color,tiles:[行ごとの数字 0水/1草/2台地], objs:[{id,x,y(足もと),flip,role,spd,pause,wander,lv(このレベルで出る),price(ショップの値段),shopLv(このレベルから買える)}]}　lv も price もない物は最初からある。

## 物ごとの設定（2026-12 追加）

| キー | 意味 |
|---|---|
| `act` | `stay` その場で / `wander` 歩き回る / `work` 働く（村人のみ） |
| `anim` | その場でする動き（図鑑の動き名、例 `eat` `attack1` `work_axe`） |
| `tool` | 村人の持ち物（`axe` `pickaxe` `hammer` `gold` `wood` `meat` `knife`） |
| `wander` | 歩く範囲（px） |
| `swim` | 1 なら水に入れる（水しぶきが出る） |
| `layer` | `ground` 地面に貼る / `obj` ふつう / `sky` いちばん上 |
| `z` | 重なりの手動調整（＋で手前、−で奥） |

### 動きのルール
- 人や動物は、立っている地面と同じ高さ（草地・台地）だけを歩く。崖の面（台地のすぐ下のマス）は通れない。
- 建物（catalog の `block`）の土台は通れない。
- 水は `swim` のときだけ。入る・出るときに水しぶき。
- `work`：歩く範囲の2倍以内にある `work` 付きの物（金の石・岩→つるはし、木→斧、まき・建物→ハンマー）へ行って作業。金・まきは持って戻る。
- 重なりは足もとの y 順。`layer` と `z` で上書き。

catalog は `tools/edprep2.py`、一覧は `tools/inv.py` で作り直せます。
