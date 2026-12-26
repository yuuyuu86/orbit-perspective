# ORBIT

視点を回して道をつなぐ、Three.js の立体パズル。全12面。

[GitHub Pages](https://yuuyuu86.github.io/orbit-perspective/)

青い点をタップして球を動かし、青い輪を目指します。左右にドラッグすると盤面が回転し、上下で見下ろす角度を調整できます。離すと最寄りの方向にそろいます。画面下のボタンや矢印キーでも90度ずつ回せます。第4面からは金の結晶をすべて集めてください。Z で一手戻し、R でやり直し、右上の「？」でヒントを表示できます。

## 開発

配布用の game.js はビルド済みです。ローカルでは python3 -m http.server 3000 で起動します。再ビルドと全ステージの検証には次のコマンドを使用します。

```sh
npm install --no-save three@0.180.0 esbuild@0.28.2
npx esbuild main.js --bundle --minify --outfile=game.js
node verify.mjs
```

Three.js の正投影カメラと WebGLRenderer で立体モデルを描画します。WebGL 2 対応のブラウザが必要です。各視点での上面の隣接関係を計算し、現在地、向き、結晶の回収状況を幅優先探索してヒントを出します。

Three.js と Space Grotesk のライセンスは THREE-LICENSE と FONT-LICENSE を参照してください。
