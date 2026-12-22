---
title: 90 日残すはずの記事が 14 日で消えていた — ON DELETE CASCADE と掃除のジョブ
date: 2026-12-22
summary: AI ニュースのアーカイブは 90 日残す設計なのに、15 日以上前の日を開くと記事が 0 件だった。14 日で消す取得元の行に ON DELETE CASCADE が付いていて、記事も一緒に消えていた。朝のダイジェストが途中で止まる問題も、ジョブを分けて直した。
tags: [ai-news-feed-app, postgres, supabase, cloudflare-workers, cron]
apps: [ai-news-feed-app]
sources:
  - https://github.com/tktk7l9/ai-news-feed-app/pull/90
  - https://www.postgresql.org/docs/current/ddl-constraints.html
  - https://developers.cloudflare.com/workers/platform/limits/
---

[AI ニュースダイジェスト](/?work=ai-news-feed-app)は、RSS から集めた記事を `raw_articles` に入れ、Gemini が選んで要約したものを `articles` に、その日の総括を `daily_digests` に保存します。残す期間は、記事と総括が 90 日、取得元の `raw_articles` が 14 日です。

2026-12-22 に本番のデータを見直すと、12/8 以前の日は総括だけがあり、記事は 1 件も残っていませんでした。修正は [#90](https://github.com/tktk7l9/ai-news-feed-app/pull/90) です。

## 掃除のジョブは、書いてあるとおりに動いていた

毎日 13:00 の掃除は、14 日を過ぎた `raw_articles` を消します。採用されなかった候補が大半なので、早く捨ててかまわないという考えでした。

ところが `articles.raw_article_id` は `raw_articles` を参照していて、外部キーに `ON DELETE CASCADE` が付いています。取得元の行を消すと、それを参照する記事も Postgres が消します。掃除のコードには `articles` を 90 日で消す処理が別に書いてあり、それだけを読むと 90 日残るように見えました。実際には、必ず先に 14 日の側が効いていました。

気づきにくかった理由は 3 つあります。

- 掃除は毎回成功し、エラーは出ない
- `delete` が返す件数は `raw_articles` の行数だけで、CASCADE で消えた行は含まれない
- トップページは当日の分なので、いつ見ても記事がある

## 採用した記事の取得元は残す

外部キーを `SET NULL` に変える案もありますが、本番のスキーマ変更が要るうえ、記事から取得元をたどれなくなります。掃除の側を直し、残っている記事が参照する行を除いて消すようにしました。

```ts
const kept = await sb.from("articles").select("raw_article_id")
  .gte("digest_date", from).lte("digest_date", to);
const keptIds = kept.data.map((a) => a.raw_article_id);

let sweep = sb.from("raw_articles").delete({ count: "exact" })
  .gte("fetched_at", sweepFrom).lt("fetched_at", sweepTo);
if (keptIds.length > 0) sweep = sweep.not("id", "in", `(${keptIds.join(",")})`);
```

除外する id は URL に載るので、全期間を対象にすると長くなりすぎます。掃除は毎日動くので、見るのは 14 日前から 18 日前までの 4 日分だけにしました。数回失敗しても、次の回で追いつきます。それより古い行は、記事のほうが 90 日で消えた後にまとめて消します。

翌日の掃除を本番のデータで読み取りだけで見積もると、これまでの条件では記事が 9 件消え、新しい条件では 0 件でした。

消えた記事は戻せません。その日のページには、記事の一覧が残っていないことを書いて、総括だけを表示します。

## 途中で止まる朝

もう 1 つ、12 月は、記事を保存した直後に処理が止まり、総括が無いまま残った日が複数ありました。原因は確定できていませんが、RSS の取得から保存までを 1 回の Worker の呼び出しで行い、無料プランの上限（CPU 10 ミリ秒、外部リクエスト 50 回）を全部の工程で分け合っていました。

上限は呼び出しごとにかかります。そこで取得と要約を別のルートに分け、Cron の handler が自分自身への service binding で順に呼ぶようにしました。同じ呼び出しの中で関数を 2 つ動かすのとは違い、それぞれに上限が付きます。

記事の保存まで進んで止まった日は、13:00 の回が総括だけを作り足します。以前は「その日の総括が無い」とだけ見て、最初からやり直していました。

## 壊れた返事を「ニュースなし」にしない

Gemini の返事が途中で切れたり JSON でなかったりすると、空の配列として扱い、「特筆すべきニュースがありませんでした」と保存していました。保存済みの日は作り直さないので、1 回の失敗がそのまま残ります。

いまは、返事が切れている、JSON として読めない、頼んだ id が 1 つも無い、のどれかなら失敗として再試行します。空の結果と失敗を同じ値で表していたことが、この不具合の元でした。

## 参考

- [ai-news-feed-app PR #90](https://github.com/tktk7l9/ai-news-feed-app/pull/90)
- [PostgreSQL: Foreign Keys（ON DELETE の節）](https://www.postgresql.org/docs/current/ddl-constraints.html)
- [Cloudflare Workers: Limits](https://developers.cloudflare.com/workers/platform/limits/)
- 前の回: [朝のダイジェストが 20 日のうち 8 日欠けていた](/blog/ai-news-missing-morning-digests)
