# ひとりの木こりと無限迷宮

1本の木と1人の木こりから始まり、施設を増やして街を発展させ、完全オートの無限迷宮に挑むスマホ向けドット絵インクリメンタルゲームです。

詳細なゲーム仕様は [SPEC.md](./SPEC.md) を参照してください。

## Windows かんたん起動（`start.bat`）

1. 初回のみコマンドプロンプトで以下を実行し、`C:\Users\reduj\Git\incremental-game` にクローンします。
   ```bat
   (if not exist "C:\Users\reduj\Git" mkdir "C:\Users\reduj\Git") & cd /d "C:\Users\reduj\Git" && git clone https://github.com/syousyouyabure-lgtm/incremental-game.git
   ```
2. 以降は `C:\Users\reduj\Git\incremental-game\start.bat` をダブルクリックするだけで起動できます。
   - 起動時に `git pull --ff-only` で最新版を自動確認（`package.json` / `package-lock.json` 更新時や初回のみ自動で `npm install`）
   - 黒いウィンドウにスマホ用の `Network: http://192.168.x.x:5173/` が表示されます

## 手元PCでの初回セットアップ & 起動

Node.js（20以降推奨）がインストールされている環境で、以下を実行します。

```bash
git clone https://github.com/syousyouyabure-lgtm/incremental-game.git
cd incremental-game
npm install
npm run dev
```

既にクローン済みの場合は、以下で最新にして起動します。

```bash
git pull
npm install
npm run dev
```

## 自宅の同じ Wi-Fi 内のスマホから遊ぶ手順

`vite.config.ts` で `host: true` を設定しているため、`npm run dev` を実行するだけで自宅ローカルネットワークからスマホで開けます（インターネット上には公開されません）。

1. PCで `npm run dev` を実行すると、ターミナルに次のようなURLが表示されます。
   ```text
   ➜  Local:   http://localhost:5173/
   ➜  Network: http://192.168.x.x:5173/
   ```
2. PCと同じ自宅 Wi-Fi に接続したスマホのブラウザで、`Network:` に表示された `http://192.168.x.x:5173/` を開きます。
3. 繋がらない場合のチェックポイント:
   - **Windows**: Defender ファイアウォールの確認画面が出たら、「プライベート ネットワーク」での Node.js 通信を許可してください。
   - **macOS**: 「システム設定 → プライバシーとセキュリティ → ローカルネットワーク」でターミナルや Node.js の通信を許可してください。
   - **Wi-Fi**: スマホとPCが同じ自宅 Wi-Fi に接続されており、ルーターのゲストネットワーク（端末間通信が遮断される設定）を使っていないことを確認してください。

## 開発・テスト用コマンド

- `npm test` : ユニットテストを実行（Vitest）
- `npm run build` : TypeScript 型チェック＋本番ビルド
- `npm run preview` : ビルド結果のプレビューサーバー起動（`http://192.168.x.x:4173/` でLAN接続可）
