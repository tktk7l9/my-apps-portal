---
title: 最初の検索を 3.1 秒から 0.2 秒に — MiniSearch を 100 行の索引に置き換える
date: 2026-12-22
summary: chronoscroll は 27,442 件の出来事の全文検索をブラウザの中で行う。最初の検索が遅い原因は索引を作る時間だった。bigram を数値にまとめて Map に入れる小さな索引に替え、結果と並び順を変えずに約 1/13 の時間にした。
tags: [chronoscroll, performance, search, web-worker]
apps: [chronoscroll]
sources:
  - https://github.com/tktk7l9/chronoscroll/pull/115
  - https://github.com/tktk7l9/chronoscroll/blob/main/docs/search-performance.md
  - https://lucaong.github.io/minisearch/
---

[chronoscroll](/?work=chronoscroll) には検索用のサーバーがありません。検索欄に触れると、全イベントの本文が入った `search.json`（4.28 MB）を Web Worker が読み込み、その場で索引を作ります。件数は 27,442 件です。

一度作れば検索は速いのですが、最初の 1 回だけは 3 秒ほど待たされていました。CPU を 4 倍遅くしたスマホ相当の条件では、索引づくりだけで約 14 秒です。

## 時間を使っていたのは、索引の入れ物

これまでは MiniSearch 7.2.0 を使っていました。日本語は単語の区切りが無いので、文字を 2 つずつずらした bigram（「東京五輪」なら「東京」「京五」「五輪」）を語として渡していました。

MiniSearch は語を基数木に入れます。前方一致やあいまい検索のための構造で、英単語のように長くて共通部分の多い語に向いています。bigram はどれも 2 文字で、検索もすべての語の完全一致しか使っていません。木を作る手間だけを払っていたことになります。

そこで `src/lib/search-index.ts` に、この用途だけの転置索引を書きました。コメントを含めて 110 行ほどです。

## bigram を 1 つの数値にする

入れ物は `Map` で、語から「文書番号, 出現回数」の並びを引きます。効いたのはキーの形です。

```ts
tokens.push(s.charCodeAt(j) * 0x10000 + s.charCodeAt(j + 1));
```

2 文字の文字列を作らず、UTF-16 のコードを 2 つ並べて 1 つの数値にします。数値キーの `Map` は、2 文字の文字列をキーにした場合より約 3 倍速く作れました。英数字の並びは今までどおり 1 語の文字列です。

文字の種類の判定も、文字ごとに正規表現を当てるのをやめ、65,536 個の表を最初に 1 回だけ作って引くようにしました。

順位の計算は MiniSearch と同じ BM25+ で、係数も既定値に合わせています。検索語はすべて含まれている必要があるので、最初の語の一致から始めて、次の語に無い文書を落としていくだけで済みます。

## 結果

| 項目 | 変更前 | 変更後 |
|---|---:|---:|
| 最初の検索で候補が出るまで（Chromium、実際の画面） | 3,104 ms | 233 ms |
| 索引を作る時間（CPU 4 倍低速） | 13,954 ms | 673 ms |
| 索引が使い続けるメモリ | 95 MB | 30 MB |
| 検索 Worker の JS（gzip 後） | 6,353 B | 1,067 B |

233 ms のうち 200 ms は、入力が止まるのを待つための時間です。4 コアのクラウド環境での計測なので、絶対値より比を見てください。`search.json` のダウンロード時間は変わらず、この表にはほとんど含まれていません。

## 同じ結果であることを確かめる

検索エンジンを替えると、速さより結果の違いが心配になります。本文の断片などから 2,950 種類の検索語を作り、新旧の両方で検索して比べました。該当のある 1,702 種類を含めて、ヒットした全件の集合と上位 20 件の順序がすべて一致しています。同じ計算式を選んだのは、この比較ができるようにするためでもありました。

## 替えてよかった理由と、替えない場合

MiniSearch が悪いわけではありません。前方一致、あいまい検索、フィールドごとの重み、文書の追加と削除のどれかを使うなら、そのまま使うほうが安全です。

chronoscroll の検索は、完全一致だけで、文書は 1 種類の短い文、索引は作ったら変更しません。使っていない機能の分まで、最初の 1 回の待ち時間として払っていました。計測の条件と全項目は [docs/search-performance.md](https://github.com/tktk7l9/chronoscroll/blob/main/docs/search-performance.md) に残してあります。

## 参考

- [chronoscroll PR #115](https://github.com/tktk7l9/chronoscroll/pull/115)
- [検索の速度の記録](https://github.com/tktk7l9/chronoscroll/blob/main/docs/search-performance.md)
- [MiniSearch](https://lucaong.github.io/minisearch/)
