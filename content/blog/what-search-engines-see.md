---
title: 画面では気づけない 5 つの抜け — 16 サイトの HTML を検索エンジンの目で読む
date: 2026-12-23
summary: 公開している 16 サイトのビルド後の HTML を、30 行ほどのスクリプトで点検した。共有画像が出ない相対パス、JavaScript で足していて検索から見えない本文、仮のまま残った連絡先、1,430 ページで同じ説明文。どれも画面を見ているだけでは分からなかった。
tags: [seo, testing, accessibility, content]
apps: [lifeplan-simulator, css-atelier, service-anatomy, elparaiso, resume]
sources:
  - https://github.com/tktk7l9/lifeplan-simulator/pull/142
  - https://github.com/tktk7l9/css-atelier/pull/77
  - https://github.com/tktk7l9/service-anatomy/pull/230
  - https://github.com/tktk7l9/elparaiso/pull/86
  - https://github.com/tktk7l9/resume/pull/110
  - https://github.com/tktk7l9/acro-finder/pull/114
  - https://ogp.me/
  - https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
---

Lighthouse の SEO が 100 でも、検索結果や共有カードが正しいとは限りません。Lighthouse は、開いた 1 ページに説明文があるかは見ますが、その説明文がほかの 1,000 ページと同じかどうかは見ないからです。

そこで、ブラウザで開く代わりに、ビルドが書き出した HTML をまとめて読む点検をしました。対象は公開している 16 サイトです。画面は何度も見ていたのに、気づいていなかった抜けが 5 種類見つかりました。

## 1. 共有画像が、相対パスだった

CSS Atelier の `og:image` は `/ogp.png` と書いてありました。ブラウザなら正しく開けるパスです。けれども、共有カードを作る SNS 側は、このタグをページから切り離して読みます。どのサイトの `/ogp.png` かが分からず、画像は出ません。

[Open Graph の仕様](https://ogp.me/)でも、画像は URL で書くことになっています。絶対 URL に直し、テストを 1 本足しました。

```ts
it("共有画像は絶対 URL", () => {
  const image = html.match(/property="og:image" content="([^"]+)"/)?.[1];
  expect(image).toMatch(/^https:\/\//);
});
```

画像のファイルはあり、タグもあり、画面にも異常はない。確かめる方法が「実際に共有してみる」しかないので、長く残っていました。

## 2. 本文が、HTML に入っていなかった

ライフプランシミュレーターの紹介ページは、最初の画面より下の部分を、読み込んだ後に JavaScript で足していました。表示を速くするつもりの工夫です。

その結果、できること、使い方、よくある質問の文章が、どれも HTML にはありませんでした。JavaScript を動かさない読み手には、見出しと最初の数行しかないページに見えます。`/#lp-faq` のように途中の見出しを指すリンクを開いても、その時点では行き先がないので、画面は動きません。

中の部品は状態を持っていなかったので、サーバー側で描くように戻しました。ローカルの Lighthouse（モバイル）は、変更前が 92 と 94、変更後が 87〜93 です。点はわずかに下がりましたが、読めない文章を速く返しても意味がないので、こちらを選びました。

## 3. 仮の連絡先が、本番に残っていた

2 を直すために同じページを読んでいて見つけたのが、フッターの `support@lifeplan.example` です。`.example` は説明用に予約された名前で、メールは届きません。「利用規約」などの 3 つのリンクも `href="#"` のままで、押しても何も起きませんでした。

見つけたのはテストです。リンク先の id が存在するかを調べるテストを書いたら、`#` だけのリンクで止まりました。リンクは、FAQ の該当する項目、ソースコード、GitHub の Issue に置き換えています。

ほかのサイトにも同じものがないか、`.example`、`href="#"`、「準備中」「coming soon」をまとめて検索しました。残っていたのは、意図して書いた「準備中」だけでした。

## 4. 1,430 ページが、同じ説明文だった

Service Anatomy には、技術やタグごとの一覧ページが 1 言語あたり約 1,430 あります。その全部が、サイト共通の説明文を使っていました。検索結果に並ぶと、タイトルの下に同じ文が繰り返されます。

手で書ける数ではないので、ページに並んでいるサービスの名前から文を組み立てました。ページごとに中身が違うなら、説明文の材料もすでにページの中にあります。重複がないことは、全ページ分のテストで確かめています。

EL PARAISO でも、5 ページがレイアウトの説明文をそのまま使っていました。こちらは数が少ないので、1 つずつ書きました。

## 5. 共有リンクが、別のページに数えられる

検索条件や選んだ項目を URL に入れるアプリでは、`/?q=…` のようなリンクが無数にできます。中身は同じページなのに、検索エンジンからは別の URL です。

どれが元のページかを示すのが canonical です。[Google の説明](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)では、重複した URL の評価を 1 つにまとめる手がかりになります。1 ページだけのアプリを中心に、10 サイトのトップページで抜けていました。

## 点検は 30 行で足りる

使ったのは、HTML のファイルを順に開いて、正規表現で数えるだけのスクリプトです。見るのは次の項目です。

| 項目 | 見つけたい抜け |
|---|---|
| 説明文とタイトルの重複 | レイアウトからの引き継ぎ |
| canonical の有無 | 条件付きの URL の分裂 |
| `og:image` の有無と、`https://` で始まるか | 出ない共有画像 |
| `<h1>` の数 | 見出しの抜けと重なり |
| サイト内リンクと `#` の行き先 | 切れたリンク、仮のリンク |
| JavaScript を除いた文字数 | HTML に入っていない本文 |

大事なのは、1 ページずつではなく、全ページを並べて比べることでした。1 ページだけを見れば、どの説明文も正しく見えます。

見つけたものは、その場で直すだけでなく、サイトごとのテストにしました。ページを足したときに、同じ抜けがまた入るからです。Next.js で共有画像が引き継がれない仕組みは、[別の記事](/blog/nextjs-share-metadata-inheritance)に書いています。

## 参考

- [The Open Graph protocol](https://ogp.me/)
- [Google 検索セントラル: 重複した URL の統合](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)
- [lifeplan-simulator #142](https://github.com/tktk7l9/lifeplan-simulator/pull/142)、[css-atelier #77](https://github.com/tktk7l9/css-atelier/pull/77)、[service-anatomy #230](https://github.com/tktk7l9/service-anatomy/pull/230)、[elparaiso #86](https://github.com/tktk7l9/elparaiso/pull/86)
