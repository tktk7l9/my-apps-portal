---
title: どのページを共有してもトップページになる — Next.js の openGraph の引き継ぎ
date: 2026-12-22
summary: ルートレイアウトに書いた openGraph の題名と URL は、自分の openGraph を持たない全ページに引き継がれる。Next.js の 8 本で下層ページがトップページとして共有されていた。題名と説明を消し、URL を「./」にして直した。
tags: [nextjs, seo, ogp, testing]
apps: [acro-finder, ai-news-feed-app, ai-primer, elparaiso, housing-performance-simulator, lifeplan-simulator, service-anatomy, my-apps-portal]
sources:
  - https://github.com/tktk7l9/acro-finder/pull/111
  - https://github.com/tktk7l9/ai-primer/pull/114
  - https://github.com/tktk7l9/service-anatomy/pull/179
  - https://github.com/tktk7l9/my-apps-portal/pull/123
  - https://nextjs.org/docs/app/api-reference/functions/generate-metadata
---

acro-finder の施設一覧の URL を貼ると、カードにはトップページの題名と説明が出て、リンク先もトップページになっていました。`<title>` は正しく施設一覧のものです。ほかの Next.js のアプリも調べると、程度の差はあれ、合わせて 8 本に同じ問題がありました。2026-12-22 にまとめて直しています。

## 原因は、ルートレイアウトの親切な初期値

ルートの `app/layout.tsx` には、よくこう書きます。

```ts
export const metadata: Metadata = {
  title: { default: TITLE, template: `%s · ${SITE_NAME}` },
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};
```

Next.js のメタデータは、レイアウトからページへ順に**浅く**マージされます。ページが `title` と `description` だけを書いた場合、この 2 つは置き換わりますが、`openGraph` と `twitter` はレイアウトのものがそのまま残ります。公式ドキュメントの Inheriting fields の節にも、`<title>` が About なのに `og:title` は Acme になる例が載っています。

`<title>` も検索結果も正しいので、ブラウザで見ているだけでは気づけません。`og:url` までトップページを指していたため、共有した先でもトップページとして扱われる状態でした。

## 直し方は、書かないこと

`openGraph.title` と `openGraph.description` が無いとき、Next.js はそのページの `title` と `description` を使って `og:title` と `og:description` を出します。`twitter` も同じです。つまりレイアウトから消すだけで、各ページのものが入ります。

```ts
openGraph: {
  type: "website",
  locale: "ja_JP",
  url: "./",
  siteName: SITE_NAME,
},
twitter: { card: "summary_large_image" },
```

`url` は `"./"` にします。`metadataBase` を設定していれば、相対パスはそのページ自身のパスとして解決されます。elparaiso では `alternates.canonical` にも同じ書き方を使い、レイアウトの 1 行で全ページに正規 URL が付くようにしました。

## 逆向きの落とし穴: 自分の openGraph を書くと画像が消える

反対のことも起きていました。acro-finder の施設ページは自分の `openGraph` を返していて、題名も URL も正しいのに、写真のない施設には共有画像がありませんでした。

ページが `openGraph` を書くと、レイアウトの `openGraph` は項目ごとではなく丸ごと置き換わります。`app/opengraph-image.tsx` からできた画像も一緒に消えます。そこで、写真が無いときの画像を名前で指定しました。

```ts
openGraph: {
  url: canonical,
  title: `${title} · ${SITE_NAME}`,
  description,
  images: [facility.image ?? "/opengraph-image"],
},
```

ai-primer と service-anatomy の `[locale]` レイアウトも、同じ理由で共有画像を落としていました。`openGraph` を途中の階層で書くなら、画像もそこに書く必要があります。

X のカードは `twitter:image` を優先するので、`openGraph.images` だけを差し替えても、X ではサイト共通の画像のままです。写真のある施設は `twitter.images` にも同じ写真を入れました。

## 確かめ方

型チェックでは落ちず、それまでのテストも見ていなかった不具合なので、ビルドした HTML を読んで確かめました。見るのは、トップ以外のページの `og:title`・`og:url`・`og:image`・`twitter:title` の 4 つです。それぞれがそのページのものなら合格です。

- **題名と URL**: トップページと同じ値なら、引き継ぎが残っている
- **画像**: タグ自体が無ければ、途中の階層の `openGraph` が消している
- **X だけ違う**: `twitter` を直し忘れている。このポートフォリオのブログ記事がこの形で、`og:title` は記事のもの、`twitter:title` はトップページのものだった

レイアウトのテストには、`openGraph` に `title` と `description` が無いことを確かめる 1 件を足しました。親切のつもりで書き足すと落ちます。

## 参考

- [acro-finder PR #111](https://github.com/tktk7l9/acro-finder/pull/111)・[ai-primer PR #114](https://github.com/tktk7l9/ai-primer/pull/114)・[service-anatomy PR #179](https://github.com/tktk7l9/service-anatomy/pull/179)・[my-apps-portal PR #123](https://github.com/tktk7l9/my-apps-portal/pull/123)
- [Next.js: generateMetadata（Merging の節）](https://nextjs.org/docs/app/api-reference/functions/generate-metadata)
