import { describe, expect, it } from "vitest";
import { listSlugs, readPost } from "@/lib/blog/load";
import { metadata as rootMetadata } from "@/app/layout";
import { metadata as homeMetadata } from "@/app/page";
import { metadata as blogMetadata } from "@/app/blog/page";
import { generateMetadata } from "@/app/blog/[slug]/page";
import sitemap from "@/app/sitemap";

describe("share metadata", () => {
  it("leaves the X title and description to each page", () => {
    // Every page inherits the layout's twitter object: a title here would label every article with it
    expect(rootMetadata.twitter).toEqual({ card: "summary_large_image" });
  });

  it("gives the home page its own canonical URL, not one every page would inherit", () => {
    expect(homeMetadata.alternates?.canonical).toBe("/");
    expect(rootMetadata.alternates).toBeUndefined();
  });

  it("names a share image on the blog list, which an openGraph object would otherwise drop", () => {
    expect(blogMetadata.openGraph?.images).toEqual(["/opengraph-image"]);
  });

  it("describes the article itself", async () => {
    const slug = listSlugs()[0];
    const metadata = await generateMetadata({ params: Promise.resolve({ slug }) });
    expect(metadata.openGraph?.title).toBe(readPost(slug).title);
    expect(metadata.twitter).toBeUndefined();
  });
});

describe("sitemap", () => {
  it("dates the blog list by the most recent change to any article", () => {
    const entries = sitemap();
    const list = entries.find((e) => e.url.endsWith("/blog"));
    const articles = entries.filter((e) => e.url.includes("/blog/")).map((e) => String(e.lastModified));
    expect(list?.lastModified).toBe(articles.toSorted().at(-1));
  });
});
