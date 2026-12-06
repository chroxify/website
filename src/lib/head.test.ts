import { describe, expect, test } from "bun:test";
import {
  absoluteUrl,
  escapeHtml,
  fillTemplate,
  headTags,
  hoistPriorityPreloads,
  inlineStylesheet,
  jsonLdText,
  normalisePath,
} from "./head";

const TEMPLATE = `<html><head>
    <meta name="description" content="Design Engineer based in Berlin, Germany." />
    <title>Christo Todorov</title>
  </head><body><div id="root"></div><script src="/a.js"></script></body></html>`;

describe("headTags", () => {
  test("titles a page with the site's name and links its canonical address", () => {
    const tags = headTags({ path: "/writing", title: "Writing", description: "Notes." });
    expect(tags).toContain("<title>Writing · Christo Todorov</title>");
    expect(tags).toContain('<link rel="canonical" href="https://chroxify.com/writing" />');
    expect(tags).toContain('<meta property="og:title" content="Writing" />');
    expect(tags).toContain('<meta property="og:url" content="https://chroxify.com/writing" />');
    expect(tags).toContain('<meta name="description" content="Notes." />');
    expect(tags).toContain('<meta property="og:image" content="https://chroxify.com/og.png" />');
    expect(tags).toContain('<meta name="twitter:card" content="summary_large_image" />');
  });

  test("gives the home page the name alone and the site's description", () => {
    const tags = headTags({ path: "/" });
    expect(tags).toContain("<title>Christo Todorov</title>");
    expect(tags).toContain('<meta property="og:type" content="website" />');
    expect(tags).toContain('content="Design Engineer based in Berlin, Germany."');
    expect(tags).toContain('href="https://chroxify.com/"');
  });

  test("marks an article with its date, and only an article", () => {
    const article = headTags({
      path: "/writing/a",
      title: "A",
      type: "article",
      date: "2026-12-04",
    });
    expect(article).toContain('<meta property="og:type" content="article" />');
    expect(article).toContain('<meta property="article:published_time" content="2026-12-04" />');
    expect(headTags({ path: "/crafts", title: "Crafts", date: "2026-12-04" })).not.toContain(
      "published_time",
    );
  });

  test("uses a page's own card and its alt text, and the site's card otherwise", () => {
    const own = headTags({
      path: "/writing/a",
      title: "A",
      image: "/og/a.png",
      imageAlt: "A, by Christo Todorov",
    });
    expect(own).toContain('<meta property="og:image" content="https://chroxify.com/og/a.png" />');
    expect(own).toContain('<meta name="twitter:image" content="https://chroxify.com/og/a.png" />');
    expect(own).toContain('<meta property="og:image:alt" content="A, by Christo Todorov" />');
    expect(own).toContain('<meta name="twitter:image:alt" content="A, by Christo Todorov" />');
    const site = headTags({ path: "/crafts", title: "Crafts" });
    expect(site).toContain('<meta property="og:image" content="https://chroxify.com/og.png" />');
    expect(site).toContain(
      '<meta property="og:image:alt" content="Christo Todorov, Design Engineer" />',
    );
  });

  test("names the author and the locale on every page", () => {
    const tags = headTags({ path: "/crafts", title: "Crafts" });
    expect(tags).toContain('<meta name="twitter:creator" content="@chroxify" />');
    expect(tags).toContain('<meta property="og:locale" content="en_US" />');
    expect(tags).not.toContain("robots");
  });

  test("keeps a noindex page out of search: no canonical, no og:url", () => {
    const tags = headTags({ path: "/404", title: "Not found", noindex: true });
    expect(tags).toContain('<meta name="robots" content="noindex" />');
    expect(tags).not.toContain("canonical");
    expect(tags).not.toContain("og:url");
    expect(tags).toContain("<title>Not found · Christo Todorov</title>");
  });

  test("writes a page's JSON-LD as one script that no text can close early", () => {
    const tags = headTags({ path: "/", jsonLd: { "@type": "Person", name: "</script><b>" } });
    expect(tags).toContain(
      '<script type="application/ld+json">{"@type":"Person","name":"\\u003c/script>\\u003cb>"}</script>',
    );
    expect(JSON.parse(jsonLdText({ name: "<a>" }))).toEqual({ name: "<a>" });
    expect(headTags({ path: "/crafts" })).not.toContain("ld+json");
  });

  test("escapes quotes and angle brackets in what the page says", () => {
    const tags = headTags({ path: "/x", title: 'Say "hi" <now>', description: "Tom & Jerry's" });
    expect(tags).toContain("<title>Say &quot;hi&quot; &lt;now&gt; · Christo Todorov</title>");
    expect(tags).toContain('content="Tom &amp; Jerry&#39;s"');
    expect(escapeHtml("<a href='x'>")).toBe("&lt;a href=&#39;x&#39;&gt;");
  });
});

describe("fillTemplate", () => {
  test("puts the head tags in place of the template's title and description", () => {
    const html = fillTemplate(
      TEMPLATE,
      { path: "/crafts", title: "Crafts", description: "Studies." },
      "<p>hi</p>",
    );
    expect(html).toContain("<title>Crafts · Christo Todorov</title>");
    expect(html).not.toContain("<title>Christo Todorov</title>");
    expect(html.match(/name="description"/g)).toHaveLength(1);
    expect(html).toContain('content="Studies."');
  });

  test("renders the markup into #root and marks the path it was rendered for", () => {
    const html = fillTemplate(TEMPLATE, { path: "/crafts" }, "<p>$& $1</p>");
    expect(html).toContain('<div id="root" data-path="/crafts"><p>$& $1</p></div>');
    expect(html).toContain('<script src="/a.js"></script>');
  });

  test("fails loudly when the template lost #root or its title", () => {
    expect(() => fillTemplate("<html><title>x</title></html>", { path: "/" }, "")).toThrow(
      "prerender into",
    );
    expect(() => fillTemplate('<div id="root"></div>', { path: "/" }, "")).toThrow(
      "prerender into",
    );
  });
});

describe("paths", () => {
  test("drops a trailing slash but keeps the root", () => {
    expect(normalisePath("/writing/")).toBe("/writing");
    expect(normalisePath("/writing")).toBe("/writing");
    expect(normalisePath("/")).toBe("/");
    expect(normalisePath("")).toBe("/");
  });

  test("makes a path absolute on the site's address", () => {
    expect(absoluteUrl("/")).toBe("https://chroxify.com/");
    expect(absoluteUrl("/work/a")).toBe("https://chroxify.com/work/a");
  });
});

describe("inlineStylesheet", () => {
  const built = `<html><head><link rel="preload" href="/f.woff2" as="font" crossorigin>
    <link rel="stylesheet" crossorigin href="/assets/index-abc.css"><title>T</title></head><body></body></html>`;

  test("swaps the stylesheet link for the stylesheet it points at", () => {
    const asked: string[] = [];
    const html = inlineStylesheet(built, (href) => {
      asked.push(href);
      return "body{color:red}";
    });
    expect(asked).toEqual(["/assets/index-abc.css"]);
    expect(html).toContain("<style>body{color:red}</style>");
    expect(html).not.toContain('rel="stylesheet"');
    expect(html).toContain('<link rel="preload" href="/f.woff2"');
  });

  test("keeps a $ in the CSS as written", () => {
    expect(inlineStylesheet(built, () => "a::after{content:'$&'}")).toContain(
      "<style>a::after{content:'$&'}</style>",
    );
  });

  test("fails without exactly one stylesheet link", () => {
    expect(() => inlineStylesheet("<head></head>", () => "")).toThrow("found 0");
    const two = built.replace("<title>", '<link rel="stylesheet" href="/b.css"><title>');
    expect(() => inlineStylesheet(two, () => "")).toThrow("found 2");
  });

  test("fails on a link with no href", () => {
    expect(() => inlineStylesheet('<link rel="stylesheet">', () => "")).toThrow("no href");
  });

  test("fails when the CSS would close the style tag", () => {
    expect(() => inlineStylesheet(built, () => "a{content:'</style>'}")).toThrow("</style");
  });
});

describe("hoistPriorityPreloads", () => {
  const page = `<html><head><link rel="preload" href="/f.woff2" as="font"><style>a{}</style></head><body><div id="root">MARKUP</div></body></html>`;
  const high = '<link rel="preload" as="image" href="/assets/photo.jpg" fetchPriority="high"/>';
  const plain = '<link rel="preload" as="image" href="/assets/avatar.webp"/>';

  test("copies the high-priority image preload ahead of the inline stylesheet", () => {
    const markup = `${plain}${high}<img src="/assets/photo.jpg">`;
    const html = hoistPriorityPreloads(page.replace("MARKUP", markup), markup);
    expect(html.indexOf(high)).toBeLessThan(html.indexOf("<style>"));
    expect(html.indexOf(high)).toBeGreaterThan(html.indexOf('href="/f.woff2"'));
    expect(html.split(high).length - 1).toBe(2);
    expect(html.indexOf(plain)).toBeGreaterThan(html.indexOf("<style>"));
  });

  test("leaves a page with no high-priority image as it is", () => {
    const html = page.replace("MARKUP", plain);
    expect(hoistPriorityPreloads(html, plain)).toBe(html);
  });

  test("falls back to the end of the head when there is no inline stylesheet", () => {
    const bare = "<html><head><title>T</title></head><body></body></html>";
    expect(hoistPriorityPreloads(bare, high)).toBe(
      `<html><head><title>T</title>${high}</head><body></body></html>`,
    );
  });

  test("fillTemplate hoists it for every page", () => {
    const html = fillTemplate(
      TEMPLATE.replace("</head>", "<style>a{}</style></head>"),
      { path: "/x" },
      high,
    );
    expect(html.indexOf(high)).toBeLessThan(html.indexOf("<style>"));
  });
});
