---
title: wrangler.jsonc を読まなくなった Vite プラグイン v2 へ — sumai-log を cf deploy に移す
date: 2026-12-21
summary: "@cloudflare/vite-plugin v2 は設定を cloudflare.config.ts から読み、ビルドの出力も変わった。sumai-log を cf migrate で移し、D1 のために wrangler.jsonc を残した理由と、プレビューで cron を外した理由をまとめる。"
tags: [sumai-log, cloudflare-workers, vite, deploy, tanstack-start]
apps: [sumai-log]
sources:
  - https://github.com/tktk7l9/sumai-log/pull/116
  - https://github.com/cloudflare/cf
---

[sumai-log](/?work=sumai-log) は TanStack Start を `@cloudflare/vite-plugin` でビルドし、Workers で動かしています。このプラグインを v1 から v2（2.1.1）へ上げたところ、そのままでは `npm run build` が「Found `wrangler.jsonc` but no `cloudflare.config.ts`」で止まりました。v2 は Worker の設定を wrangler.jsonc から読まなくなり、TypeScript で書く `cloudflare.config.ts` が必須になったためです（[#116](https://github.com/tktk7l9/sumai-log/pull/116)・12/17）。

## cf migrate で設定を作る

設定は手で書き写さず、公式の CLI [cf](https://github.com/cloudflare/cf)（1.1.0）の `cf migrate` で wrangler.jsonc から生成しました。名前、互換日付、`nodejs_compat`、D1 と R2 のバインディング、vars、カスタムドメイン、workers.dev、毎日の cron がそのまま移ります。生成された TODO を片づけたあとの変更は次のとおりです。

| 項目 | v1 | v2 |
|---|---|---|
| Worker の設定 | wrangler.jsonc | cloudflare.config.ts |
| デプロイ | `npm run build && wrangler deploy` | `cf deploy`（ビルドも行う） |
| ビルドの出力 | `dist/` | `.cloudflare/output/` |
| 型 | — | tsconfig に `.cloudflare/types` を追加 |

出力先が変わったので `.gitignore` に `.cloudflare/` を足しました。`wrangler secret put` で入れたシークレットは Worker に残り、`cf deploy` でも消えません。`upload_source_maps` は移りませんが、ビルドの出力にソースマップが含まれ、`cf deploy` がそれを上げます。

## wrangler.jsonc を消さない理由

v2 にしたあとも wrangler.jsonc は残しています。D1 のマイグレーションを当てる `db:*` スクリプトは wrangler CLI で、テストの `@cloudflare/vitest-plugin` もまだ wrangler.jsonc を読むからです。同じバインディングが 2 つのファイルに書かれることになるので、cloudflare.config.ts の冒頭に「バインディングや vars を変えるときは両方を揃える」と書き、どちらがどこで読まれるかを残しました。

## プレビューでは cron を外す

sumai-log には、毎朝 6 時（日本時間。cron は `0 21 * * *`）に業者のお知らせと動画を取り込む cron があります。ところが PR ごとのプレビューを作る `cf previews deploy` は、ビルド出力からのデプロイで triggers を受け付けません。そこで `defineConfig` に関数を渡し、プレビューのときだけ triggers を外しました。

```ts
export default defineConfig(({ isPreview }) => ({
  worker: {
    // ...
    triggers: isPreview
      ? undefined
      : [triggers.scheduled({ schedule: '0 21 * * *' })],
  },
}))
```

もともと、この取り込みは本番だけで動けば十分です。設定ではプレビューも本番と同じ D1 を指すので、定期の書き込みを本番だけに限っておくほうが扱いやすくもあります。

## Workers Builds のコマンドを先に変える

v2 の出力は `wrangler deploy` では扱えません。Workers Builds を使っている場合、マージする前にダッシュボードのコマンドを変えておく必要があります。

- **本番**: Build command は `npm run build` のまま、Deploy command を `npx cf deploy --prebuilt` にする
- **PR のプレビュー**: Non-production branch deploy command を `npx cf previews deploy` にする

プレビューの欄に `cf deploy` を入れると、PR のたびに本番へデプロイされてしまいます。逆にコマンドを変えずにマージした場合はデプロイが失敗しますが、本番は前のバージョンのまま動き続けます。壊れ方が安全な側なのは救いでした。

マージ前には、CI と同じ format:check・typecheck・テスト・build がすべて通ること、`npm audit` が 0 件であること、`npx cf deploy --dry-run` でビルドとバインディングの確認まで通ることを確かめました。

## 参考

- [sumai-log PR #116](https://github.com/tktk7l9/sumai-log/pull/116)（v2 への移行と cf deploy）
- [cloudflare/cf](https://github.com/cloudflare/cf)（`cf migrate`・`cf deploy`・`cf previews deploy`）
