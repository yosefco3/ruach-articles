import { describe, it, expect, vi } from "vitest";

// Mock the db module to prevent env validation chain
vi.mock("./db", () => ({
  getArticleBySlug: vi.fn(),
  getArticles: vi.fn(),
  getCategoryBySlug: vi.fn(),
  getDerechContent: vi.fn(),
  getBookBySlug: vi.fn(),
  getBookById: vi.fn(),
  getTeacherBySlug: vi.fn(),
  getEventBySlug: vi.fn(),
  getSiteSettings: vi.fn(),
}));
vi.mock("./db/tarot", () => ({ getCardText: vi.fn() }));

import {
  injectMetaTags,
  toAbsoluteImageUrl,
  stripMdLite,
  derechFaqItems,
  resolveDerechSeo,
} from "./seo";
import { getDerechContent } from "./db";
import { DEFAULT_DERECH_CONTENT } from "@shared/derech";
import { SITE_URL_PRODUCTION } from "@shared/const";
import { CONSTELLATION_VISIBLE } from "@shared/constellation/visibility";
import { RIKMA_VISIBLE } from "@shared/rikma/visibility";

describe("SEO Meta Injection", () => {
  const baseHtml = `<!doctype html>
<html lang="he" dir="rtl">
<head>
    <link rel="icon" type="image/png" href="/favicon.png">
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1" />
    <!-- SEO_HEAD_START -->
    <title>דרך הרוח – מאמרים ברוחניות, פילוסופיה וריפוי</title>
    <meta name="description" content="האתר של יוסף כהן" />
    <!-- SEO_HEAD_END -->
    <link rel="preconnect" href="https://fonts.googleapis.com" />
</head>
<body>
    <div id="root"></div>
</body>
</html>`;

  it("replaces SEO tags between markers", () => {
    const result = injectMetaTags(baseHtml, {
      title: "Test Article – דרך הרוח",
      description: "Test description",
      ogTitle: "Test Article",
      ogDescription: "Test description",
      ogImage: "https://example.com/image.jpg",
      ogUrl: "https://ruachwisdom.org/article/test",
      ogType: "article",
      ogLocale: "he_IL",
      canonicalUrl: "https://ruachwisdom.org/article/test",
    });

    expect(result).toContain("<title>Test Article – דרך הרוח</title>");
    expect(result).toContain('content="Test description"');
    expect(result).toContain('content="Test Article"');
    expect(result).toContain('content="https://example.com/image.jpg"');
    expect(result).toContain('href="https://ruachwisdom.org/article/test"');
    // Markers should still be present
    expect(result).toContain("<!-- SEO_HEAD_START -->");
    expect(result).toContain("<!-- SEO_HEAD_END -->");
  });

  it("preserves non-SEO head elements", () => {
    const result = injectMetaTags(baseHtml, {
      title: "New Title",
      description: "New desc",
      ogTitle: "OG Title",
      ogDescription: "OG Desc",
      ogUrl: "https://ruachwisdom.org",
      ogType: "website",
      ogLocale: "he_IL",
      canonicalUrl: "https://ruachwisdom.org",
    });

    expect(result).toContain('href="/favicon.png"');
    expect(result).toContain('charset="UTF-8"');
    expect(result).toContain("fonts.googleapis.com");
  });

  it("escapes HTML in meta values", () => {
    const result = injectMetaTags(baseHtml, {
      title: 'Article with "quotes" & <tags>',
      description: 'Desc with "quotes" & <tags>',
      ogTitle: 'OG "quotes" & <tags>',
      ogDescription: 'OG "quotes"',
      ogUrl: "https://ruachwisdom.org/article/test",
      ogType: "article",
      ogLocale: "he_IL",
      canonicalUrl: "https://ruachwisdom.org/article/test",
    });

    // Should NOT contain raw unescaped characters in tag content
    expect(result).not.toMatch(/<title>.*<tags>.*<\/title>/);
    // The title tag should properly escape
    expect(result).toContain("\x26lt;");
    expect(result).toContain("\x26quot;");
  });

  it("includes og:image when provided", () => {
    const result = injectMetaTags(baseHtml, {
      title: "Test",
      description: "Test",
      ogTitle: "Test",
      ogDescription: "Test",
      ogImage: "https://ruachwisdom.org/cover.jpg",
      ogUrl: "https://ruachwisdom.org/article/test",
      ogType: "article",
      ogLocale: "he_IL",
      canonicalUrl: "https://ruachwisdom.org/article/test",
    });

    expect(result).toContain('property="og:image"');
    expect(result).toContain("cover.jpg");
  });

  describe("toAbsoluteImageUrl", () => {
    it("prefixes relative upload paths with the production origin", () => {
      expect(toAbsoluteImageUrl("/uploads/attachments/abc.jpg")).toBe(
        `${SITE_URL_PRODUCTION}/uploads/attachments/abc.jpg`
      );
    });

    it("adds a missing leading slash", () => {
      expect(toAbsoluteImageUrl("uploads/abc.jpg")).toBe(
        `${SITE_URL_PRODUCTION}/uploads/abc.jpg`
      );
    });

    it("passes absolute http(s) URLs through unchanged", () => {
      expect(toAbsoluteImageUrl("https://cdn.example.com/abc.jpg")).toBe(
        "https://cdn.example.com/abc.jpg"
      );
    });

    it("returns undefined for empty values", () => {
      expect(toAbsoluteImageUrl(null)).toBeUndefined();
      expect(toAbsoluteImageUrl(undefined)).toBeUndefined();
      expect(toAbsoluteImageUrl("")).toBeUndefined();
    });
  });

  it("always emits og:site_name", () => {
    const result = injectMetaTags(baseHtml, {
      title: "Test",
      description: "Test",
      ogTitle: "Test",
      ogDescription: "Test",
      ogUrl: "https://ruachwisdom.org",
      ogType: "website",
      ogLocale: "he_IL",
      canonicalUrl: "https://ruachwisdom.org",
    });
    expect(result).toContain('property="og:site_name"');
    expect(result).not.toContain('property="article:');
  });

  it("emits article:* meta and image:alt for articles, skipping absent fields", () => {
    const result = injectMetaTags(baseHtml, {
      title: "Test",
      description: "Test",
      ogTitle: "Test",
      ogDescription: "Test",
      ogImage: "https://ruachwisdom.org/cover.jpg",
      ogImageAlt: "כותרת המאמר",
      ogUrl: "https://ruachwisdom.org/article/test",
      ogType: "article",
      ogLocale: "he_IL",
      canonicalUrl: "https://ruachwisdom.org/article/test",
      articleMeta: {
        publishedTime: "2026-01-01T00:00:00.000Z",
        author: "יוסף כהן",
        section: "רמב\"ם",
      },
    });
    expect(result).toContain('property="article:published_time" content="2026-01-01T00:00:00.000Z"');
    expect(result).toContain('property="article:author"');
    expect(result).toContain('property="article:section"');
    expect(result).toContain('property="og:image:alt"');
    expect(result).toContain('name="twitter:image:alt"');
    // modifiedTime was not supplied → no tag
    expect(result).not.toContain('property="article:modified_time"');
  });

  it("emits JSON-LD script tags from the jsonLd payload", () => {
    const result = injectMetaTags(baseHtml, {
      title: "Test",
      description: "Test",
      ogTitle: "Test",
      ogDescription: "Test",
      ogUrl: "https://ruachwisdom.org",
      ogType: "website",
      ogLocale: "he_IL",
      canonicalUrl: "https://ruachwisdom.org",
      jsonLd: [{ "@type": "WebSite" }, { "@type": "Organization" }],
    });

    expect(result).toContain('<script type="application/ld+json">');
    expect(result).toContain('"@type":"WebSite"');
    expect(result).toContain('"@type":"Organization"');
  });

  it("escapes </script> inside JSON-LD to prevent breakout", () => {
    const result = injectMetaTags(baseHtml, {
      title: "Test",
      description: "Test",
      ogTitle: "Test",
      ogDescription: "Test",
      ogUrl: "https://ruachwisdom.org",
      ogType: "website",
      ogLocale: "he_IL",
      canonicalUrl: "https://ruachwisdom.org",
      jsonLd: { name: "</script><img src=x>" },
    });

    expect(result).not.toContain("</script><img");
    expect(result).toContain("\\u003c/script");
  });

  it("omits og:image when not provided", () => {
    const result = injectMetaTags(baseHtml, {
      title: "Test",
      description: "Test",
      ogTitle: "Test",
      ogDescription: "Test",
      ogUrl: "https://ruachwisdom.org",
      ogType: "website",
      ogLocale: "he_IL",
      canonicalUrl: "https://ruachwisdom.org",
    });

    expect(result).not.toContain('property="og:image"');
  });

  describe("derech FAQPage (GEO)", () => {
    it("stripMdLite unwraps bold and links", () => {
      expect(stripMdLite("קטע **מודגש** עם [קישור](/article/x) בפנים")).toBe(
        "קטע מודגש עם קישור בפנים",
      );
    });

    it("derechFaqItems mirrors the visible page content", () => {
      const items = derechFaqItems(DEFAULT_DERECH_CONTENT);
      expect(items.length).toBe(4);
      expect(items[0].question).toBe("מהי דרך הרוח?");
      // Answers are plain text — no markdown-lite artifacts survive.
      for (const it of items) {
        expect(it.answer).not.toMatch(/\*\*|\]\(/);
      }
      // The principles answer enumerates all five, title + law.
      const principles = items.find((i) => i.question.includes("העקרונות"));
      expect(principles?.answer).toContain("1. התפתחות, לא השגה");
      expect(principles?.answer).toContain("5. החוש להרמוניה");
    });

    it("resolveDerechSeo builds FAQ from DB content when present", async () => {
      const custom = {
        ...DEFAULT_DERECH_CONTENT,
        opening: ["פתיח מותאם מה-DB", ""],
      };
      vi.mocked(getDerechContent).mockResolvedValue(custom as any);

      const seo = await resolveDerechSeo();
      const lds = seo.jsonLd as object[];
      expect(seo.canonicalUrl).toBe(`${SITE_URL_PRODUCTION}/derech`);
      const faq = lds.find((ld: any) => ld["@type"] === "FAQPage") as any;
      expect(faq).toBeDefined();
      expect(faq.mainEntity[0].acceptedAnswer.text).toBe("פתיח מותאם מה-DB");
    });

    it("resolveDerechSeo falls back to the default content on DB failure", async () => {
      vi.mocked(getDerechContent).mockRejectedValue(new Error("db down"));

      const seo = await resolveDerechSeo();
      const lds = seo.jsonLd as object[];
      const faq = lds.find((ld: any) => ld["@type"] === "FAQPage") as any;
      expect(faq.mainEntity.length).toBe(4);
      expect(faq.mainEntity[0].name).toBe("מהי דרך הרוח?");
    });
  });
});
describe("static route SEO — /tarot", () => {
  it("seoMiddleware resolves a head for /tarot and applySeoToHtml injects it", async () => {
    const { seoMiddleware, applySeoToHtml } = await import("./seo");
    const req = { method: "GET", path: "/tarot" } as any;
    await seoMiddleware(req, {} as any, () => {});
    const html = applySeoToHtml(
      `<!doctype html><html><head><!-- SEO_HEAD_START --><title>x</title><!-- SEO_HEAD_END --></head><body></body></html>`,
      req,
    );
    expect(html).toContain("קריאת טארוט אונליין חינם");
    expect(html).toContain(`${SITE_URL_PRODUCTION}/tarot`);
    expect(html).toContain('og:type" content="website"');
  });
});

describe("static route SEO — /tarot/deck", () => {
  it("seoMiddleware resolves a head for the deck gallery page", async () => {
    const { seoMiddleware, applySeoToHtml } = await import("./seo");
    const req = { method: "GET", path: "/tarot/deck" } as any;
    await seoMiddleware(req, {} as any, () => {});
    const html = applySeoToHtml(
      `<!doctype html><html><head><!-- SEO_HEAD_START --><title>x</title><!-- SEO_HEAD_END --></head><body></body></html>`,
      req,
    );
    expect(html).toContain("החפיסה המלאה — 78 קלפי הטארוט של דרך הרוח");
    expect(html).toContain(`${SITE_URL_PRODUCTION}/tarot/deck`);
  });
});

describe("static route SEO — /accessibility", () => {
  it("seoMiddleware resolves a head for the accessibility statement page", async () => {
    const { seoMiddleware, applySeoToHtml } = await import("./seo");
    const req = { method: "GET", path: "/accessibility" } as any;
    await seoMiddleware(req, {} as any, () => {});
    const html = applySeoToHtml(
      `<!doctype html><html><head><!-- SEO_HEAD_START --><title>x</title><!-- SEO_HEAD_END --></head><body></body></html>`,
      req,
    );
    expect(html).toContain("הצהרת נגישות | דרך הרוח");
    expect(html).toContain(`${SITE_URL_PRODUCTION}/accessibility`);
  });
});

describe("static route SEO — /privacy, /terms, /unsubscribe", () => {
  const shell = `<!doctype html><html><head><!-- SEO_HEAD_START --><title>x</title><!-- SEO_HEAD_END --></head><body></body></html>`;
  async function run(path: string) {
    const { seoMiddleware, applySeoToHtml, pageStatus } = await import("./seo");
    const req = { method: "GET", path } as any;
    await seoMiddleware(req, {} as any, () => {});
    return { status: pageStatus(req), html: applySeoToHtml(shell, req) };
  }

  it("/privacy has its own head and is not a 404", async () => {
    const { status, html } = await run("/privacy");
    expect(status).not.toBe(404);
    expect(html).toContain("מדיניות פרטיות | דרך הרוח");
    expect(html).toContain(`${SITE_URL_PRODUCTION}/privacy`);
  });

  it("/terms has its own head and is not a 404", async () => {
    const { status, html } = await run("/terms");
    expect(status).not.toBe(404);
    expect(html).toContain("תנאי שימוש | דרך הרוח");
    expect(html).toContain(`${SITE_URL_PRODUCTION}/terms`);
  });

  it("/unsubscribe is noindex but not a 404", async () => {
    const { status, html } = await run("/unsubscribe");
    expect(status).not.toBe(404);
    expect(html).toContain('<meta name="robots" content="noindex" />');
    expect(html).toContain("הסרה מרשימת הדיוור | דרך הרוח");
  });

  it.runIf(!CONSTELLATION_VISIBLE)("the hidden constellation pages are a real 404", async () => {
    for (const path of [
      "/constellation",
      "/constellation/cards",
      "/constellation/table",
      "/constellation/session",
    ]) {
      const { status, html } = await run(path);
      expect(status, path).toBe(404);
      expect(html, path).not.toContain("השדה");
    }
  });

  it.runIf(!RIKMA_VISIBLE)("the hidden rikma pages are a real 404", async () => {
    for (const path of ["/rikma", "/rikma/session"]) {
      const { status, html } = await run(path);
      expect(status, path).toBe(404);
      expect(html, path).not.toContain("ריקמת הרוח");
    }
  });

  it.runIf(RIKMA_VISIBLE)("the rikma pages are noindex but not a 404", async () => {
    for (const [path, title] of [
      ["/rikma", "ריקמת הרוח | דרך הרוח"],
      ["/rikma/session", "סשן | ריקמת הרוח"],
    ]) {
      const { status, html } = await run(path);
      expect(status, path).not.toBe(404);
      expect(html).toContain('<meta name="robots" content="noindex" />');
      expect(html).toContain(title);
    }
  });

  it.runIf(CONSTELLATION_VISIBLE)("the constellation pages are noindex but not a 404", async () => {
    for (const [path, title] of [
      ["/constellation", "השדה | דרך הרוח"],
      ["/constellation/cards", "הקלפים | השדה"],
      ["/constellation/table", "השולחן | השדה"],
      ["/constellation/session", "סשן | השדה"],
    ]) {
      const { status, html } = await run(path);
      expect(status, path).not.toBe(404);
      expect(html).toContain('<meta name="robots" content="noindex" />');
      expect(html).toContain(title);
    }
  });
});

describe("tarot card page SEO — /tarot/card/<slug>", () => {
  it("builds a search-targeted head from the DB summary + card image", async () => {
    const { resolveTarotCardSeo } = await import("./seo");
    const { getCardText } = await import("./db/tarot");
    vi.mocked(getCardText).mockResolvedValue({
      cardId: "major-00",
      name: "",
      summary: "התחלה חדשה, תמימות",
      interpretation: "<p>...</p>",
    } as any);

    const seo = await resolveTarotCardSeo("the-fool");
    expect(seo).not.toBeNull();
    expect(seo!.title).toBe("השוטה — פירוש הקלף בטארוט | דרך הרוח");
    expect(seo!.description).toContain("התחלה חדשה");
    expect(seo!.description).toContain("The Fool");
    expect(seo!.canonicalUrl).toBe(`${SITE_URL_PRODUCTION}/tarot/card/the-fool`);
    expect(seo!.ogImage).toContain("/tarot-cards/major-00.webp");
    const lds = seo!.jsonLd as object[];
    expect(JSON.stringify(lds)).toContain("BreadcrumbList");
  });

  it("falls back to a generic description when the DB is empty, and honors name overrides", async () => {
    const { resolveTarotCardSeo } = await import("./seo");
    const { getCardText } = await import("./db/tarot");
    vi.mocked(getCardText).mockResolvedValue(undefined as any);
    const seo = await resolveTarotCardSeo("ace-of-cups");
    expect(seo!.title).toContain("אס הגביעים");
    expect(seo!.description).toContain("Ace of Cups");
  });

  it("returns null for an unknown slug (SPA 404)", async () => {
    const { resolveTarotCardSeo } = await import("./seo");
    expect(await resolveTarotCardSeo("not-a-card")).toBeNull();
  });

  it("seoMiddleware routes /tarot/card/<slug> to the card resolver", async () => {
    const { seoMiddleware, applySeoToHtml } = await import("./seo");
    const { getCardText } = await import("./db/tarot");
    vi.mocked(getCardText).mockResolvedValue(undefined as any);
    const req = { method: "GET", path: "/tarot/card/the-tower" } as any;
    await seoMiddleware(req, {} as any, () => {});
    const html = applySeoToHtml(
      `<!doctype html><html><head><!-- SEO_HEAD_START --><title>x</title><!-- SEO_HEAD_END --></head><body></body></html>`,
      req,
    );
    expect(html).toContain("המגדל הבוער — פירוש הקלף בטארוט");
    expect(html).toContain(`${SITE_URL_PRODUCTION}/tarot/card/the-tower`);
  });
});

describe("static route SEO — /tarot/guide (pillar)", () => {
  it("serves the guide head with FAQPage JSON-LD mirroring the shared FAQ", async () => {
    const { seoMiddleware, applySeoToHtml } = await import("./seo");
    const req = { method: "GET", path: "/tarot/guide" } as any;
    await seoMiddleware(req, {} as any, () => {});
    const html = applySeoToHtml(
      `<!doctype html><html><head><!-- SEO_HEAD_START --><title>x</title><!-- SEO_HEAD_END --></head><body></body></html>`,
      req,
    );
    expect(html).toContain("המדריך לקלפי הטארוט");
    expect(html).toContain(`${SITE_URL_PRODUCTION}/tarot/guide`);
    expect(html).toContain("FAQPage");
    expect(html).toContain("האם הטארוט מגיד עתידות?");
  });
});

describe("seoMiddleware — HTTP status (real 404 instead of soft 404)", () => {
  const shell = `<!doctype html><html><head><!-- SEO_HEAD_START --><title>x</title><!-- SEO_HEAD_END --></head><body></body></html>`;

  async function run(path: string) {
    const { seoMiddleware, applySeoToHtml, pageStatus } = await import("./seo");
    const req = { method: "GET", path } as any;
    const next = vi.fn();
    await seoMiddleware(req, {} as any, next);
    return { status: pageStatus(req), html: applySeoToHtml(shell, req), next };
  }

  it("unknown article → 404 with a noindex head and no canonical", async () => {
    const { getArticleBySlug } = await import("./db");
    vi.mocked(getArticleBySlug).mockResolvedValue(undefined as any);
    const { status, html } = await run("/article/no-such-slug");
    expect(status).toBe(404);
    expect(html).toContain('<meta name="robots" content="noindex" />');
    expect(html).not.toContain('rel="canonical"');
    expect(html).toContain("הדף לא נמצא");
  });

  it("unpublished article → 404", async () => {
    const { getArticleBySlug } = await import("./db");
    vi.mocked(getArticleBySlug).mockResolvedValue({ slug: "draft", published: false } as any);
    expect((await run("/article/draft")).status).toBe(404);
  });

  it("/category/<anything> → 301 to /books (categories became the archive taxonomy)", async () => {
    const { seoMiddleware } = await import("./seo");
    const res = { redirect: vi.fn() } as any;
    const next = vi.fn();
    await seoMiddleware({ method: "GET", path: "/category/%D7%9B%D7%9C%D7%9C%D7%99" } as any, res, next);
    expect(res.redirect).toHaveBeenCalledWith(301, "/books");
    expect(next).not.toHaveBeenCalled();
  });

  it("a malformed percent sequence does not crash the middleware", async () => {
    expect((await run("/%E0%A4%A")).status).toBe(404);
  });

  it("unknown tarot card → 404", async () => {
    expect((await run("/tarot/card/no-such-card")).status).toBe(404);
  });

  it("unknown top-level path → 404", async () => {
    expect((await run("/blog")).status).toBe(404);
    expect((await run("/articles")).status).toBe(404);
    expect((await run("/tarot/nope")).status).toBe(404);
  });

  it("a file path that reached the renderer does not exist → 404", async () => {
    expect((await run("/assets/nope.js")).status).toBe(404);
  });

  it("static public pages, home, profiles → 200 with a canonical", async () => {
    for (const p of ["/", "/about", "/contact", "/books", "/teachers", "/tarot/guide", "/profile/12"]) {
      const { status, html, next } = await run(p);
      expect(status, p).toBe(200);
      expect(html, p).toContain('rel="canonical"');
      expect(next).toHaveBeenCalled();
    }
  });

  it("a trailing slash does not turn a live page into a 404", async () => {
    expect((await run("/about/")).status).toBe(200);
    expect((await run("/tarot/")).status).toBe(200);
  });

  it("admin pages are left alone (status 200, no head resolved)", async () => {
    const { status, next } = await run("/admin/new");
    expect(status).toBe(200);
    expect(next).toHaveBeenCalled();
  });

  it("a DB failure while resolving an article does not become a 404", async () => {
    const { getArticleBySlug } = await import("./db");
    vi.mocked(getArticleBySlug).mockRejectedValue(new Error("db down"));
    expect((await run("/article/whatever")).status).toBe(200);
  });

  it("a legacy slug that no longer resolves → 301 to the renamed article", async () => {
    const { seoMiddleware } = await import("./seo");
    const { getArticleBySlug } = await import("./db");
    vi.mocked(getArticleBySlug).mockResolvedValue(undefined as any);
    const req = { method: "GET", path: "/article/-" } as any;
    const res = { redirect: vi.fn() } as any;
    const next = vi.fn();
    await seoMiddleware(req, res, next);
    expect(res.redirect).toHaveBeenCalledWith(301, "/article/my-sources-of-authority");
    expect(next).not.toHaveBeenCalled();
  });

  it("a retired (archived) article slug that no longer resolves → 301 to the method page", async () => {
    const { seoMiddleware } = await import("./seo");
    const { getArticleBySlug } = await import("./db");
    vi.mocked(getArticleBySlug).mockResolvedValue(undefined as any);
    const req = { method: "GET", path: "/article/urzelcovmd" } as any;
    const res = { redirect: vi.fn() } as any;
    const next = vi.fn();
    await seoMiddleware(req, res, next);
    expect(res.redirect).toHaveBeenCalledWith(301, "/derech");
    expect(next).not.toHaveBeenCalled();
  });

  it("a retired slug that still resolves in the DB is served normally (not deleted yet)", async () => {
    const { getArticleBySlug, getCategoryBySlug } = await import("./db");
    vi.mocked(getArticleBySlug).mockResolvedValue({
      slug: "urzelcovmd", title: "t", published: true, category: "c", createdAt: new Date(), updatedAt: new Date(),
    } as any);
    vi.mocked(getCategoryBySlug).mockResolvedValue(undefined as any);
    const { status } = await run("/article/urzelcovmd");
    expect(status).toBe(200);
  });

  it("an unknown slug that is neither legacy nor retired stays a 404", async () => {
    const { getArticleBySlug } = await import("./db");
    vi.mocked(getArticleBySlug).mockResolvedValue(undefined as any);
    const { status } = await run("/article/never-existed");
    expect(status).toBe(404);
  });

  it("a legacy slug that still resolves is served as-is (rename not applied yet)", async () => {
    const { getArticleBySlug, getCategoryBySlug } = await import("./db");
    vi.mocked(getArticleBySlug).mockResolvedValue({
      slug: "-", title: "t", published: true, category: "c", createdAt: new Date(), updatedAt: new Date(),
    } as any);
    vi.mocked(getCategoryBySlug).mockResolvedValue(undefined as any);
    const { status, html } = await run("/article/-");
    expect(status).toBe(200);
    expect(html).toContain("/article/-");
  });

  it("pageStatus defaults to 200 when the middleware did not run", async () => {
    const { pageStatus } = await import("./seo");
    expect(pageStatus({} as any)).toBe(200);
  });

  // ── site-pivot-books: /books, /book/<slug>, /book/<slug>/<chapter> ──
  const book = (o: Record<string, unknown> = {}) => ({
    id: 5, slug: "derech-haruach", title: "דרך הרוח", subtitle: "הנבואה הטבעית", blurb: "<p>על הספר <b>בקצרה</b>.</p>",
    coverImage: "/uploads/cover.webp", status: "coming_soon", visible: true, publisher: "", purchaseLinks: null,
    tocJson: null, year: null, pages: null, isbn: "", sortOrder: 0, createdAt: new Date(), updatedAt: new Date(), ...o,
  });
  const chapter = (o: Record<string, unknown> = {}) => ({
    id: 70, slug: "mavo", title: "מבוא: האלבום", excerpt: "", body: "<p>x</p>", coverImage: null, category: "derech-haruach",
    tags: "", published: true, createdAt: new Date("2026-10-01"), updatedAt: new Date("2026-10-02"), authorId: 1,
    authorName: "Yosef Cohen", bookId: 5, bookRole: "chapter", chapterNo: 0, chapterLabel: "מבוא", ...o,
  });

  it("/books is a static public page", async () => {
    const { status, html } = await run("/books");
    expect(status).toBe(200);
    expect(html).toContain(`${SITE_URL_PRODUCTION}/books`);
  });

  it("hidden or missing book → 404 noindex; visible book → 200 with Book JSON-LD", async () => {
    const { getBookBySlug } = await import("./db");
    vi.mocked(getBookBySlug).mockResolvedValue(book({ visible: false }) as any);
    expect((await run("/book/derech-haruach")).status).toBe(404);
    vi.mocked(getBookBySlug).mockResolvedValue(undefined as any);
    expect((await run("/book/nope")).status).toBe(404);

    vi.mocked(getBookBySlug).mockResolvedValue(book({ status: "available",
      purchaseLinks: '[{"label":"בוקפוד","url":"https://bookfood.co.il/x","kind":"print"}]' }) as any);
    const { status, html } = await run("/book/derech-haruach");
    expect(status).toBe(200);
    expect(html).toContain('rel="canonical" href="https://ruachwisdom.org/book/derech-haruach"');
    expect(html).toContain("על הספר בקצרה.");
    expect(html).toContain('"@type":"Book"');
    expect(html).toContain('"@type":"Offer"');
    expect(html).toContain("https://ruachwisdom.org/uploads/cover.webp");
    expect(html).toContain("יונתן בן חנן");
  });

  it("chapter page: 404 unless published, attached to this book, and the book is visible", async () => {
    const { getBookBySlug, getArticleBySlug } = await import("./db");
    vi.mocked(getBookBySlug).mockResolvedValue(book() as any);
    vi.mocked(getArticleBySlug).mockResolvedValue(chapter({ bookId: 9 }) as any);
    expect((await run("/book/derech-haruach/mavo")).status).toBe(404);
    vi.mocked(getArticleBySlug).mockResolvedValue(chapter({ published: false }) as any);
    expect((await run("/book/derech-haruach/mavo")).status).toBe(404);
    vi.mocked(getArticleBySlug).mockResolvedValue(chapter() as any);
    vi.mocked(getBookBySlug).mockResolvedValue(book({ visible: false }) as any);
    expect((await run("/book/derech-haruach/mavo")).status).toBe(404);

    vi.mocked(getBookBySlug).mockResolvedValue(book() as any);
    const { status, html } = await run("/book/derech-haruach/mavo");
    expect(status).toBe(200);
    expect(html).toContain('rel="canonical" href="https://ruachwisdom.org/book/derech-haruach/mavo"');
    expect(html).toContain('"@type":"BlogPosting"');
    expect(html).toContain("מבוא: האלבום");
    expect(html).not.toContain("Yosef Cohen");
  });

  it("/article/<slug> of a chapter → 301 to its URL under the book", async () => {
    const { seoMiddleware } = await import("./seo");
    const { getArticleBySlug, getBookById } = await import("./db");
    vi.mocked(getArticleBySlug).mockResolvedValue(chapter() as any);
    vi.mocked(getBookById).mockResolvedValue(book() as any);
    const res = { redirect: vi.fn() } as any;
    const next = vi.fn();
    await seoMiddleware({ method: "GET", path: "/article/mavo" } as any, res, next);
    expect(res.redirect).toHaveBeenCalledWith(301, "/book/derech-haruach/mavo");
    expect(next).not.toHaveBeenCalled();
  });

  it("htmlToDescription strips tags and cuts at a word boundary", async () => {
    const { htmlToDescription } = await import("./seo");
    expect(htmlToDescription("<p>שלום&nbsp;<b>עולם</b></p>")).toBe("שלום עולם");
    const long = htmlToDescription("<p>" + "מילה ".repeat(60) + "</p>", 100);
    expect(long.length).toBeLessThanOrEqual(101);
    expect(long.endsWith("…")).toBe(true);
    expect(htmlToDescription(null)).toBe("");
  });

  it("/teachers is static; teacher page 404 when hidden, Person JSON-LD when visible, never leaks contactEmail", async () => {
    expect((await run("/teachers")).status).toBe(200);
    const { getTeacherBySlug } = await import("./db");
    const t = { id: 1, slug: "yonatan", name: "יונתן בן חנן", photo: "/uploads/y.webp", tagline: "מייסד", area: "ירושלים", formats: "",
      bio: null, quote: null, website: "https://example.com", publicEmail: "", phone: "", contactEmail: "secret@example.com",
      userId: null, isFounder: true, visible: false, sortOrder: 0, createdAt: new Date(), updatedAt: new Date() };
    vi.mocked(getTeacherBySlug).mockResolvedValue(t as any);
    expect((await run("/teacher/yonatan")).status).toBe(404);
    vi.mocked(getTeacherBySlug).mockResolvedValue({ ...t, visible: true } as any);
    const { status, html } = await run("/teacher/yonatan");
    expect(status).toBe(200);
    expect(html).toContain('"@type":"Person"');
    expect(html).toContain('rel="canonical" href="https://ruachwisdom.org/teacher/yonatan"');
    expect(html).toContain("https://example.com");
    expect(html).not.toContain("secret@example.com");
  });

  it("events: /events and /event/<slug> are 404 while the section is off; Event JSON-LD when on", async () => {
    const { getSiteSettings, getEventBySlug } = await import("./db");
    const e = { id: 1, slug: "sadna", title: "סדנת נשימה", description: "<p>ערב אחד</p>", startsAt: new Date("2027-01-01T18:00:00Z"),
      endsAt: null, location: "ירושלים", isOnline: false, registrationUrl: "https://tickets.example/x", price: "120 ₪",
      teacherId: null, bookId: null, coverImage: null, published: true, createdAt: new Date(), updatedAt: new Date() };
    vi.mocked(getSiteSettings).mockResolvedValue({ eventsVisible: false } as any);
    vi.mocked(getEventBySlug).mockResolvedValue(e as any);
    expect((await run("/events")).status).toBe(404);
    expect((await run("/event/sadna")).status).toBe(404);
    vi.mocked(getSiteSettings).mockResolvedValue({ eventsVisible: true } as any);
    expect((await run("/events")).status).toBe(200);
    const { status, html } = await run("/event/sadna");
    expect(status).toBe(200);
    expect(html).toContain('"@type":"Event"');
    expect(html).toContain("OfflineEventAttendanceMode");
    expect(html).toContain("https://tickets.example/x");
    vi.mocked(getEventBySlug).mockResolvedValue({ ...e, published: false } as any);
    expect((await run("/event/sadna")).status).toBe(404);
  });
});
