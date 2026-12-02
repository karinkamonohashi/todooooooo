# 島づくりエディタ（Tiny Swords）

PC向けの配置エディタ。地面をぬる（ふち・角・崖・波の泡は自動）、物を置く・動かす、役割（今日のクエスト・休む場所・相棒・宝箱・地図）をつける、お試しで動きを確認、保存、Claudeへ送る。
`ts/` は Tiny Swords（Free Pack と Update 010 の飾り）を整理したもの。`ts/catalog.json` にコマの大きさ・速さ・止まる時間などの設定（scratchpad の edprep.py で生成）。
送られてくるデータ：{name,w,h,color,tiles:[行ごとの数字 0水/1草/2台地], objs:[{id,x,y(足もと),flip,role,spd,pause,wander,lv(このレベルで出る),price(ショップの値段),shopLv(このレベルから買える)}]}　lv も price もない物は最初からある。
