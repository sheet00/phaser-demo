# Phaser Demo

## Elephant Grand Prix

PCのブラウザーで `/elephant-rodeo` を開く。5頭のCPUと3周を走り、コース別の自己ベストと最高着順（3位以内のトロフィー）を同じブラウザーに保存する。キーボードだけでコース選択から再挑戦まで操作できる。前を走る象の背後を追い続けるとスリップストリーム（気流加速）が発動する。

| キー | 操作 |
| --- | --- |
| ← → ／ A D | コース選択、レース中のハンドル操作 |
| Enter | レース開始、結果画面で再挑戦 |
| T ／ H | タイトルでCPUの強さを変更、遊び方を開く |
| ↑ ↓ ／ W S | アクセルとブレーキ。オートアクセル中でも3灯目にアクセルを押して発走まで保つと急発進 |
| Space ／ Z | ホップ。カーブで長押しして離すとターボ。ジャンプ台では長押しで滑空 |
| X ／ Shift | 取得したアイテムを使う |
| C | 地上で突進して縞の柵を破壊。空中で踏みつけ |
| V | 前方に放水し、罠や追尾弾を消す。水色の路面で2回分まで補給 |
| Esc ／ P | 一時停止・再開。停止中は左右キーで解説を切り替える |
| B ／ M ／ F | オートアクセル（初期値はオン）、音、全画面を切り替える |
| R | 一時停止中と結果画面で同じコースをやり直す |
| Q | 一時停止中と結果画面ではコース選択、タイトルではゲーム一覧に戻る |
| H | 結果画面からゲーム一覧に戻る |

走行は `src/components/elephant-rodeo/simulation.ts` で毎秒120ステップ進める。地形と仕掛けの位置は `types.ts` の `COURSE_LAYOUTS` を参照する。Node.js 24 ではこのディレクトリで `npm run test:rodeo` を実行すると、ブラウザーを起動せずに入力・走行・対戦・着順・レース進行のテストを実行できる。入力と時間間隔を不規則にした連戦テストは標準で9戦。Bash からは `RODEO_STRESS_RUNS=360 npm run test:rodeo` で360戦に増やせる。

## ドミニオンのネット対戦

2つのターミナルでフロントエンドとCloudflare Workerを起動する。WorkerとDurable Objectはローカルで動き、フロントエンドのビルドは不要。

```bash
rtk npm run dev:worker
rtk npm run dev
```

Viteは `/api/dominion` をローカルのWorkerへ転送する。`http://localhost:5173/dominion` で「友達とネット対戦」を選び、作成者と参加者がそれぞれプレイヤー名を入力する。作成した招待リンクを別のブラウザーで開く。席トークンはブラウザーのローカルストレージに保存され、再読み込み後の復帰に使う。

Cloudflareへの配信設定はリポジトリ直下の `wrangler.json` にある。対戦部屋は7日後に削除される。切断後5分が経過すると、残ったプレイヤーが切断勝ちを確定できる。

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```
