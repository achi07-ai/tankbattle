# 🛡️ ブロックでバトル！AI戦車プログラミング対戦

小学生向けのビジュアルプログラミング（Google Blockly）で2台の戦車AIを組み、対戦させるWebアプリケーションです。  
**Google Blockly 本体とアイコン・効果音をすべて同梱しているため、インターネット接続がないオフライン環境でも、Web公開でもそのまま動作します。**

---

## 💻 方法1：USBメモリ・ZIPファイルで他のPCに配って遊ぶ（完全オフライン対応）

1. 配布用ZIP（`tank-battle-blockly-portable.zip`）を他のPCにコピーします。
2. ZIPファイルを右クリック → **「すべて展開」** でフォルダを取り出します（ZIPのまま開くと正しく動作しない場合があります）。
3. 展開されたフォルダ内の **`index.html`** をダブルクリックしてブラウザ（Chrome / Edge / Safari / Firefox）で開きます。

> 💡 インターネットが繋がらない教室やPCでも、そのまま動作します。

---

## 🌐 方法2：URLで誰でも遊べるように無料公開する

### A. Netlify Drop（一番かんたん・アカウント作成後にドラッグ＆ドロップするだけ）
1. [Netlify Drop](https://app.netlify.com/drop) にアクセスします（無料アカウントでログイン）。
2. **`tank-battle-blockly` フォルダごと**画面の枠にドラッグ＆ドロップします。
3. 数秒で `https://xxxxx.netlify.app` のような公開URLが発行されます。そのURLを他のPCやタブレットから開くだけで遊べます！

### B. GitHub Pages（ずっと使える無料URLを作りたい場合）
1. GitHubで新しいリポジトリ（例: `tank-battle-blockly`）を作成します（Public設定）。
2. このフォルダ内のすべてのファイル（`vendor/` フォルダや `.nojekyll` も含む）をアップロードまたは `git push` します。
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Tank Battle Blockly"
   git branch -M main
   git remote add origin https://github.com/<あなたのID>/tank-battle-blockly.git
   git push -u origin main
   ```
3. リポジトリの **Settings → Pages → Build and deployment** で、Source を **Deploy from a branch**、Branch を **`main` / `/ (root)`** に設定して **Save** します。
4. 1〜2分待つと `https://<あなたのID>.github.io/tank-battle-blockly/` で公開されます。

---

## 📂 含まれているファイル
- `index.html` : ゲーム本体（ここを開いて起動します）
- `guide.html` / `guide.css` : 小学生向けのあそびかた説明Webサイト（インタラクティブ体験つき）
- `style.css` : デザイン・レイアウト
- `blocks.js` : 日本語カスタムBlocklyブロック定義
- `game.js` : 2D戦車バトルエンジン・AI実行ランナー・ファイル保存/読込機能
- `vendor/blockly/` : オフライン動作用に同梱した Google Blockly v10.4.3 本体とメディアファイル（Apache License 2.0）
- `strongest-ai.json` : ゲーム内の「📂 ファイル読込」から読み込める最強サンプルAI
- `.nojekyll` : GitHub Pages 公開用設定ファイル
