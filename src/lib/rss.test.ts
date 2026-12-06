import { describe, expect, test } from "bun:test";
import { rfc822, rssXml, sitemapXml } from "./rss";

const posts = [
  { slug: "newer", title: "Newer & better", description: "The <second> one.", date: "2026-12-04" },
  { slug: "older", title: "Older", description: "The first.", date: "2026-01-02" },
];

describe("rssXml", () => {
  test("lists each post with its address, date and escaped text, in the order given", () => {
    const xml = rssXml(posts);
    expect(xml.match(/<item>/g)).toHaveLength(2);
    expect(xml.indexOf("Newer")).toBeLessThan(xml.indexOf("Older"));
    expect(xml).toContain("<title>Newer &amp; better</title>");
    expect(xml).toContain("<description>The &lt;second&gt; one.</description>");
    expect(xml).toContain("<link>https://chroxify.com/writing/newer</link>");
    expect(xml).toContain('<guid isPermaLink="true">https://chroxify.com/writing/newer</guid>');
    expect(xml).toContain("<pubDate>Fri, 04 Dec 2026 12:00:00 GMT</pubDate>");
    expect(xml).toContain("<lastBuildDate>Fri, 04 Dec 2026 12:00:00 GMT</lastBuildDate>");
    expect(xml).toContain('<atom:link href="https://chroxify.com/rss.xml" rel="self"');
    expect(xml).toContain("<author>chroxify@gmail.com (Christo Todorov)</author>");
    expect(xml).toContain("<description>Notes on interfaces, motion and the details in between");
  });

  test("is a valid, empty channel when nothing is published", () => {
    const xml = rssXml([]);
    expect(xml).toStartWith('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain("<channel>");
    expect(xml).not.toContain("<item>");
    expect(xml).not.toContain("lastBuildDate");
  });

  test("dates a post at noon UTC, so no reader's zone moves its day", () => {
    expect(rfc822("2024-05-12")).toBe("Sun, 12 May 2024 12:00:00 GMT");
  });
});

describe("sitemapXml", () => {
  test("lists every page by its full address, with a date when it has one", () => {
    const xml = sitemapXml([{ path: "/" }, { path: "/crafts/folder", date: "2024-05-12" }]);
    expect(xml).toContain("<loc>https://chroxify.com/</loc>");
    expect(xml).toContain("<loc>https://chroxify.com/crafts/folder</loc>\n    <lastmod>2024-05-12</lastmod>");
    expect(xml.match(/<url>/g)).toHaveLength(2);
    expect(xml.match(/lastmod/g)).toHaveLength(2);
  });
});
