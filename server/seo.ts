import { type Request, type Response, type NextFunction } from "express";
import { getArticleBySlug, getArticles, getCategoryBySlug, getDerechContent, getBookBySlug, getBookById, getTeacherBySlug, getEventBySlug, getSiteSettings } from "./db";
import { parsePurchaseLinks, BOOK_STATUS_LABELS } from "@shared/books";
import { getCardText } from "./db/tarot";
import { cardBySlug, cardImagePath, cardSlug } from "@shared/tarot";
import { TAROT_GUIDE_FAQ } from "@shared/tarotGuide";
import { SITE_URL_PRODUCTION, SITE_NAME as BRAND, SITE_DESCRIPTION, AUTHOR_NAME } from "@shared/const";
import { legacyArticleSlugTarget } from "@shared/legacySlugs";
import { isRetiredArticle, RETIRED_ARTICLE_TARGET } from "@shared/retiredArticles";
import { siteLd, articleLd, bookLd, personLd, eventLd, breadcrumbLd, faqPageLd, jsonLdToScript, type FaqItem } from "./jsonld";
import { DEFAULT_DERECH_CONTENT, type DerechContent } from "@shared/derech";
import { CONSTELLATION_VISIBLE } from "@shared/constellation/visibility";
import { RIKMA_VISIBLE } from "@shared/rikma/visibility";

// ─── Types ───────────────────────────────────────────────────────────────────

interface SeoData {
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  ogImage?: string;
  ogUrl: string;
  ogType: string;
  ogLocale: string;
  canonicalUrl: string;
  /** Emit <meta name="robots" content="noindex"> and no canonical (404 pages). */
  noindex?: boolean;
  jsonLd?: object | object[];
  ogImageAlt?: string;
  articleMeta?: {
    publishedTime?: string;
    modifiedTime?: string;
    author?: string;
    section?: string;
  };
}

const SITE_NAME = BRAND;

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * OG crawlers (WhatsApp, Facebook, Twitter…) require absolute image URLs.
 * Locally-stored covers come back as relative paths (e.g. "/uploads/…"), so
 * prefix them with the production origin; absolute (R2/CDN) URLs pass through.
 */
export function toAbsoluteImageUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  if (/^https?:\/\//i.test(url)) return url;
  return `${SITE_URL_PRODUCTION}${url.startsWith("/") ? "" : "/"}${url}`;
}

// ─── Default SEO (fallback) ─────────────────────────────────────────────────

const DEFAULT_SEO: SeoData = {
  title: "דרך הרוח – הנבואה הטבעית: ספרים, קריאות ומורים",
  description: SITE_DESCRIPTION,
  ogTitle: "דרך הרוח – הנבואה הטבעית",
  ogDescription: SITE_DESCRIPTION,
  ogImage: `${SITE_URL_PRODUCTION}/og-image.jpg`,
  ogUrl: SITE_URL_PRODUCTION,
  ogType: "website",
  ogLocale: "he_IL",
  canonicalUrl: SITE_URL_PRODUCTION,
  jsonLd: siteLd(),
};

/** Head for a page that does not exist — served with HTTP 404 (see pageStatus). */
export const NOT_FOUND_SEO: SeoData = {
  title: "הדף לא נמצא – דרך הרוח",
  description: "הדף שחיפשתם אינו קיים. אולי הכתובת שגויה, או שהדף הוסר.",
  ogTitle: "הדף לא נמצא – דרך הרוח",
  ogDescription: "הדף שחיפשתם אינו קיים.",
  ogUrl: SITE_URL_PRODUCTION,
  ogType: "website",
  ogLocale: "he_IL",
  canonicalUrl: SITE_URL_PRODUCTION,
  noindex: true,
};

// ─── HTML Injection ─────────────────────────────────────────────────────────

function buildSeoTags(data: SeoData): string {
  const tags: string[] = [
    `<title>${escapeHtml(data.title)}</title>`,
    `<meta name="description" content="${escapeHtml(data.description)}" />`,
    `<meta property="og:title" content="${escapeHtml(data.ogTitle)}" />`,
    `<meta property="og:description" content="${escapeHtml(data.ogDescription)}" />`,
    `<meta property="og:url" content="${escapeHtml(data.ogUrl)}" />`,
    `<meta property="og:type" content="${escapeHtml(data.ogType)}" />`,
    `<meta property="og:locale" content="${escapeHtml(data.ogLocale)}" />`,
    `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`,
    `<link rel="alternate" type="application/rss+xml" title="${escapeHtml(SITE_NAME)}" href="${SITE_URL_PRODUCTION}/rss.xml" />`,
  ];

  // A page that does not exist must not advertise a canonical URL (Google would
  // treat the 404 as a duplicate of it) and must not be indexed.
  if (data.noindex) {
    tags.push(`<meta name="robots" content="noindex" />`);
  } else {
    tags.push(`<link rel="canonical" href="${escapeHtml(data.canonicalUrl)}" />`);
  }

  if (data.ogImage) {
    tags.push(`<meta property="og:image" content="${escapeHtml(data.ogImage)}" />`);
    if (data.ogImageAlt) {
      tags.push(`<meta property="og:image:alt" content="${escapeHtml(data.ogImageAlt)}" />`);
    }
  }

  // article:* Open Graph properties — only the ones we actually have.
  if (data.articleMeta) {
    const m = data.articleMeta;
    if (m.publishedTime)
      tags.push(`<meta property="article:published_time" content="${escapeHtml(m.publishedTime)}" />`);
    if (m.modifiedTime)
      tags.push(`<meta property="article:modified_time" content="${escapeHtml(m.modifiedTime)}" />`);
    if (m.author)
      tags.push(`<meta property="article:author" content="${escapeHtml(m.author)}" />`);
    if (m.section)
      tags.push(`<meta property="article:section" content="${escapeHtml(m.section)}" />`);
  }

  // Twitter / X card — mirrors the OG tags so shared links render a rich preview.
  tags.push(
    `<meta name="twitter:card" content="${data.ogImage ? "summary_large_image" : "summary"}" />`,
    `<meta name="twitter:title" content="${escapeHtml(data.ogTitle)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(data.ogDescription)}" />`,
  );
  if (data.ogImage) {
    tags.push(`<meta name="twitter:image" content="${escapeHtml(data.ogImage)}" />`);
    if (data.ogImageAlt) {
      tags.push(`<meta name="twitter:image:alt" content="${escapeHtml(data.ogImageAlt)}" />`);
    }
  }

  // Structured data (schema.org) — one <script> per payload.
  const lds = Array.isArray(data.jsonLd) ? data.jsonLd : data.jsonLd ? [data.jsonLd] : [];
  for (const ld of lds) {
    tags.push(`<script type="application/ld+json">${jsonLdToScript(ld)}</script>`);
  }

  return `    <!-- SEO_HEAD_START -->\n${tags.join("\n")}\n    <!-- SEO_HEAD_END -->`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "\x26amp;")
    .replace(/"/g, "\x26quot;")
    .replace(/</g, "\x26lt;")
    .replace(/>/g, "\x26gt;");
}

export function injectMetaTags(html: string, seo: SeoData): string {
  const seoBlock = buildSeoTags(seo);
  // Replace everything between the markers (inclusive)
  return html.replace(
    /<!-- SEO_HEAD_START -->[\s\S]*?<!-- SEO_HEAD_END -->/,
    seoBlock
  );
}

// ─── Static per-route SEO ───────────────────────────────────────────────────

const ICHING_SEO: SeoData = {
  title: "קריאת אי צ׳ינג — רוּחַ",
  description:
    "הטל מטבעות וקבל קריאת אי-צ'ינג חיה בעברית — סֵפֶר הַתְּמוּרוֹת, פרשנות מעמיקה לכל הקסגרמה וקו משתנה.",
  ogTitle: "קריאת אי צ׳ינג — רוּחַ",
  ogDescription:
    "הטל מטבעות וקבל קריאת אי-צ'ינג חיה בעברית — סֵפֶר הַתְּמוּרוֹת.",
  ogUrl: `${SITE_URL_PRODUCTION}/iching`,
  ogType: "website",
  ogLocale: "he_IL",
  canonicalUrl: `${SITE_URL_PRODUCTION}/iching`,
  jsonLd: siteLd(),
};

const DERECH_SEO: SeoData = {
  title: "דרך הרוח — הנבואה הטבעית | דרך הרוח",
  description:
    "השיטה שמאחורי כל המאמרים באתר: חמישה עקרונות לקשר חי, טבעי ובלתי-מתווך עם האל — מהרמב\"ם והרמח\"ל ועד דון חואן.",
  ogTitle: "דרך הרוח — הנבואה הטבעית",
  ogDescription:
    "השיטה שמאחורי כל המאמרים באתר: חמישה עקרונות לקשר חי, טבעי ובלתי-מתווך עם האל.",
  ogUrl: `${SITE_URL_PRODUCTION}/derech`,
  ogType: "website",
  ogLocale: "he_IL",
  canonicalUrl: `${SITE_URL_PRODUCTION}/derech`,
  jsonLd: siteLd(),
};

const TAROT_SEO: SeoData = {
  title: "קריאת טארוט אונליין חינם — שליפת קלפים בעברית | דרך הרוח",
  description:
    "קריאת טארוט אונליין בחינם: שלפו שלושה קלפים מחפיסת ריידר־וייט מקורית שצוירה לאתר, עם פירוש מלא בעברית לכל קלף. מראה סמלית להבנת המצב — לא הגדת עתידות, והשאלה אינה נשמרת.",
  ogTitle: "קריאת טארוט אונליין חינם — דרך הרוח",
  ogDescription:
    "שלפו שלושה קלפים מחפיסה מקורית עם פירוש מלא בעברית — חינם, והשאלה אינה נשמרת.",
  ogUrl: `${SITE_URL_PRODUCTION}/tarot`,
  ogType: "website",
  ogLocale: "he_IL",
  canonicalUrl: `${SITE_URL_PRODUCTION}/tarot`,
  jsonLd: siteLd(),
};

const TAROT_DECK_SEO: SeoData = {
  title: "החפיסה המלאה — 78 קלפי הטארוט של דרך הרוח",
  description:
    "כל 78 הקלפים של חפיסת הטארוט המקורית שצוירה לאתר בסגנון גואש — ארקנה גדולה וארבע הסדרות, צמודים לקומפוזיציות הקלאסיות של ריידר־וייט, בלי צלבים ובלי עירום. כולל הורדה חופשית.",
  ogTitle: "החפיסה המלאה — 78 קלפי הטארוט של דרך הרוח",
  ogDescription:
    "כל 78 הקלפים של החפיסה המקורית של האתר, בסגנון גואש — כולל הורדה חופשית.",
  ogUrl: `${SITE_URL_PRODUCTION}/tarot/deck`,
  ogType: "website",
  ogLocale: "he_IL",
  canonicalUrl: `${SITE_URL_PRODUCTION}/tarot/deck`,
  jsonLd: siteLd(),
};

const ACCESSIBILITY_SEO: SeoData = {
  title: "הצהרת נגישות | דרך הרוח",
  description:
    "הצהרת הנגישות של אתר דרך הרוח: מה הותאם באתר, מה עדיין לא נגיש במלואו ואיך פונים אלינו.",
  ogTitle: "הצהרת נגישות | דרך הרוח",
  ogDescription: "מה הותאם באתר דרך הרוח לנגישות ואיך פונים אלינו.",
  ogUrl: `${SITE_URL_PRODUCTION}/accessibility`,
  ogType: "website",
  ogLocale: "he_IL",
  canonicalUrl: `${SITE_URL_PRODUCTION}/accessibility`,
  jsonLd: siteLd(),
};

const PRIVACY_SEO: SeoData = {
  title: "מדיניות פרטיות | דרך הרוח",
  description:
    "מדיניות הפרטיות של אתר דרך הרוח: איזה מידע נאסף, לשם מה, למי הוא מועבר ואילו זכויות יש לכם.",
  ogTitle: "מדיניות פרטיות | דרך הרוח",
  ogDescription: "איזה מידע אתר דרך הרוח אוסף ולמי הוא מועבר.",
  ogUrl: `${SITE_URL_PRODUCTION}/privacy`,
  ogType: "website",
  ogLocale: "he_IL",
  canonicalUrl: `${SITE_URL_PRODUCTION}/privacy`,
  jsonLd: siteLd(),
};

const TERMS_SEO: SeoData = {
  title: "תנאי שימוש | דרך הרוח",
  description:
    "תנאי השימוש באתר דרך הרוח: התוכן והקריאות, תגובות, זכויות יוצרים ואחריות.",
  ogTitle: "תנאי שימוש | דרך הרוח",
  ogDescription: "תנאי השימוש באתר דרך הרוח.",
  ogUrl: `${SITE_URL_PRODUCTION}/terms`,
  ogType: "website",
  ogLocale: "he_IL",
  canonicalUrl: `${SITE_URL_PRODUCTION}/terms`,
  jsonLd: siteLd(),
};

/** Newsletter unsubscribe landing page — a utility page, kept out of the index. */
const UNSUBSCRIBE_SEO: SeoData = {
  title: "הסרה מרשימת הדיוור | דרך הרוח",
  description: "הסרה מרשימת הדיוור של אתר דרך הרוח.",
  ogTitle: "הסרה מרשימת הדיוור | דרך הרוח",
  ogDescription: "הסרה מרשימת הדיוור של אתר דרך הרוח.",
  ogUrl: `${SITE_URL_PRODUCTION}/unsubscribe`,
  ogType: "website",
  ogLocale: "he_IL",
  canonicalUrl: `${SITE_URL_PRODUCTION}/unsubscribe`,
  noindex: true,
};

/** "השדה": לא מקושר ולא מאונדקס בשלב הזה, ולכן גם לא ב-sitemap. */
const constellationSeo = (path: string, title: string): SeoData => ({
  title,
  description:
    "קונסטלציה משפחתית עם קלפים: מניחים דמויות על שולחן, מסתכלים ומזיזים.",
  ogTitle: title,
  ogDescription:
    "קונסטלציה משפחתית עם קלפים: מניחים דמויות על שולחן, מסתכלים ומזיזים.",
  ogUrl: `${SITE_URL_PRODUCTION}${path}`,
  ogType: "website",
  ogLocale: "he_IL",
  canonicalUrl: `${SITE_URL_PRODUCTION}${path}`,
  noindex: true,
});

const TAROT_GUIDE_SEO: SeoData = {
  title: "המדריך לקלפי הטארוט — פירוש כל 78 הקלפים בעברית | דרך הרוח",
  description:
    "מה זה טארוט, מהי חפיסת ריידר־וייט (1909), מה ההבדל בין ארקנה גדולה לקטנה ואיך קוראים פריסת שלושה קלפים — מדריך מלא בעברית עם קישור לפירוש של כל אחד מ-78 הקלפים.",
  ogTitle: "המדריך לקלפי הטארוט — פירוש כל 78 הקלפים",
  ogDescription:
    "מדריך מלא בעברית: מבנה החפיסה, שיטת שלושת הקלפים, ופירוש לכל 78 הקלפים.",
  ogUrl: `${SITE_URL_PRODUCTION}/tarot/guide`,
  ogType: "article",
  ogLocale: "he_IL",
  canonicalUrl: `${SITE_URL_PRODUCTION}/tarot/guide`,
  jsonLd: [
    siteLd(),
    faqPageLd(TAROT_GUIDE_FAQ.map((f) => ({ question: f.question, answer: f.answer }))),
    breadcrumbLd([
      { name: "דרך הרוח", url: SITE_URL_PRODUCTION },
      { name: "טארוט", url: `${SITE_URL_PRODUCTION}/tarot` },
      { name: "המדריך לקלפים", url: `${SITE_URL_PRODUCTION}/tarot/guide` },
    ]),
  ],
};

const BOOKS_SEO: SeoData = {
  title: "הספרים – דרך הרוח",
  description: "ספרי שיטת דרך הרוח — הנבואה הטבעית: תקצירים, תוכן עניינים, פרקים לדוגמה וחומרי עזר.",
  ogTitle: "הספרים – דרך הרוח",
  ogDescription: "ספרי שיטת דרך הרוח — הנבואה הטבעית: תקצירים, תוכן עניינים, פרקים לדוגמה וחומרי עזר.",
  ogUrl: `${SITE_URL_PRODUCTION}/books`,
  ogType: "website",
  ogLocale: "he_IL",
  canonicalUrl: `${SITE_URL_PRODUCTION}/books`,
};

const TEACHERS_SEO: SeoData = {
  title: "מורים בשיטה – דרך הרוח",
  description: "מורי שיטת דרך הרוח — הנבואה הטבעית: מי מלמד ומלווה, היכן, ומה כתבו.",
  ogTitle: "מורים בשיטה – דרך הרוח",
  ogDescription: "מורי שיטת דרך הרוח — הנבואה הטבעית: מי מלמד ומלווה, היכן, ומה כתבו.",
  ogUrl: `${SITE_URL_PRODUCTION}/teachers`,
  ogType: "website",
  ogLocale: "he_IL",
  canonicalUrl: `${SITE_URL_PRODUCTION}/teachers`,
};

const CONSTELLATION_ROUTE_SEO: Record<string, SeoData> = {
  "/constellation": constellationSeo("/constellation", "השדה | דרך הרוח"),
  "/constellation/cards": constellationSeo(
    "/constellation/cards",
    "הקלפים | השדה"
  ),
  "/constellation/session": constellationSeo(
    "/constellation/session",
    "סשן | השדה"
  ),
  "/constellation/table": constellationSeo(
    "/constellation/table",
    "השולחן | השדה"
  ),
};

/** "ריקמת הרוח": לא מקושר ולא מאונדקס בשלב הזה, ולכן גם לא ב-sitemap. */
const RIKMA_ROUTE_SEO: Record<string, SeoData> = {
  "/rikma": constellationSeo("/rikma", "ריקמת הרוח | דרך הרוח"),
  "/rikma/session": constellationSeo("/rikma/session", "סשן | ריקמת הרוח"),
};

const STATIC_ROUTE_SEO: Record<string, SeoData> = {
  "/books": BOOKS_SEO,
  "/teachers": TEACHERS_SEO,
  "/iching": ICHING_SEO,
  "/tarot": TAROT_SEO,
  "/tarot/deck": TAROT_DECK_SEO,
  "/tarot/guide": TAROT_GUIDE_SEO,
  "/derech": DERECH_SEO,
  "/accessibility": ACCESSIBILITY_SEO,
  "/privacy": PRIVACY_SEO,
  "/terms": TERMS_SEO,
  "/unsubscribe": UNSUBSCRIBE_SEO,
  ...(CONSTELLATION_VISIBLE ? CONSTELLATION_ROUTE_SEO : {}),
  ...(RIKMA_VISIBLE ? RIKMA_ROUTE_SEO : {}),
};

// ─── /derech FAQPage (GEO) ──────────────────────────────────────────────────

/** markdown-lite → plain text: **bold** unwrapped, [text](url) → text. */
export function stripMdLite(s: string): string {
  return s
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\*\*([^*]*)\*\*/g, "$1");
}

/**
 * Q&A pairs for the FAQPage schema, derived from the DerechContent that the
 * page actually renders (Google requires FAQ markup to mirror visible text).
 */
export function derechFaqItems(c: DerechContent): FaqItem[] {
  const items: FaqItem[] = [];

  if (c.opening[0]) {
    items.push({ question: "מהי דרך הרוח?", answer: stripMdLite(c.opening[0]) });
  }
  if (c.opening[1]) {
    items.push({
      question: "מדוע השם \"דרך הרוח — הנבואה הטבעית\"?",
      answer: stripMdLite(c.opening[1]),
    });
  }
  if (c.principles.length) {
    items.push({
      question: `מהם ${c.principlesTitle} של דרך הרוח?`,
      answer: c.principles
        .map((p, i) => `${i + 1}. ${p.title} — ${stripMdLite(p.law)}`)
        .join(" "),
    });
  }
  if (c.inItems.length && c.outItems.length) {
    items.push({
      question: "מה נכנס לאתר — ומה נשאר בחוץ?",
      answer:
        `בפנים: ${c.inItems.map(stripMdLite).join("; ")}. ` +
        `בחוץ: ${c.outItems.map(stripMdLite).join("; ")}.`,
    });
  }
  return items;
}

/**
 * /derech SEO — static meta plus JSON-LD built from the live page content
 * (DB-stored, editable in /admin/derech; falls back to the built-in default,
 * exactly like the page itself). Never throws — worst case returns DERECH_SEO.
 */
export async function resolveDerechSeo(): Promise<SeoData> {
  let content: DerechContent = DEFAULT_DERECH_CONTENT;
  try {
    content = (await getDerechContent()) ?? DEFAULT_DERECH_CONTENT;
  } catch (err) {
    console.warn("[SEO] Error fetching derech content:", err);
  }
  return {
    ...DERECH_SEO,
    jsonLd: [siteLd(), faqPageLd(derechFaqItems(content))],
  };
}

// ─── Tarot card pages (/tarot/card/<slug>) ─────────────────────────────────

/**
 * SEO לדף קלף בודד — הכותרת מכוונת לשאילתת החיפוש ("פירוש קלף X בטארוט"),
 * התיאור הוא שורת המהות מה-DB (fallback לתיאור גנרי), והתמונה היא איור
 * הקלף המקורי. null לקלף לא-קיים → SPA 404.
 */
export async function resolveTarotCardSeo(slug: string): Promise<SeoData | null> {
  const card = cardBySlug(slug);
  if (!card) return null;

  let row: { name: string; summary: string } | undefined;
  try {
    row = await getCardText(card.id);
  } catch (err) {
    console.warn("[SEO] Error fetching tarot card text:", err);
  }
  const name = row?.name.trim() ? row.name : card.he;
  const cardUrl = `${SITE_URL_PRODUCTION}/tarot/card/${cardSlug(card)}`;
  const title = `${name} — פירוש הקלף בטארוט | דרך הרוח`;
  const description = row?.summary.trim()
    ? `${name} (${card.en}) — ${row.summary}. פירוש מלא של הקלף בחפיסת ריידר־וייט, מתוך חפיסת הטארוט המקורית של דרך הרוח.`
    : `פירוש הקלף ${name} (${card.en}) בטארוט — משמעות, סמליות ומה הוא אומר בקריאה.`;
  const image = toAbsoluteImageUrl(cardImagePath(card.id));

  return {
    title,
    description,
    ogTitle: title,
    ogDescription: description,
    ogImage: image,
    ogImageAlt: `קלף ${name} — חפיסת הטארוט של דרך הרוח`,
    ogUrl: cardUrl,
    ogType: "article",
    ogLocale: "he_IL",
    canonicalUrl: cardUrl,
    jsonLd: [
      articleLd({
        title,
        url: cardUrl,
        description,
        image,
        authorName: AUTHOR_NAME,
      }),
      breadcrumbLd([
        { name: "דרך הרוח", url: SITE_URL_PRODUCTION },
        { name: "טארוט", url: `${SITE_URL_PRODUCTION}/tarot` },
        { name, url: cardUrl },
      ]),
    ],
  };
}

// ─── Route Matchers ─────────────────────────────────────────────────────────

/**
 * Public routes that always exist (mirror of client/src/routes/public.tsx).
 * Anything else that is not an article / category / tarot card / profile / admin
 * path is a 404 — the server used to answer 200 for every URL ("soft 404"), so
 * Google could not tell a removed page from a live one.
 */
const STATIC_PUBLIC_PATHS = new Set([
  "/",
  "/books",
  "/teachers",
  "/my-teacher-profile",
  "/about",
  "/contact",
  "/derech",
  "/accessibility",
  "/privacy",
  "/terms",
  "/unsubscribe",
  "/iching",
  "/tarot",
  "/tarot/deck",
  "/tarot/guide",
  // "השדה" מוסתר (CONSTELLATION_VISIBLE): בלי הנתיבים האלה כאן התשובה היא 404 אמיתי
  ...(CONSTELLATION_VISIBLE ? Object.keys(CONSTELLATION_ROUTE_SEO) : []),
  // "ריקמת הרוח" מוסתרת (RIKMA_VISIBLE): בלי הנתיבים האלה כאן התשובה היא 404 אמיתי
  ...(RIKMA_VISIBLE ? Object.keys(RIKMA_ROUTE_SEO) : []),
]);

function isProfilePath(pathname: string): boolean {
  return /^\/profile\/[^/]+$/.test(pathname);
}

/** Normalise "/about/" → "/about" for matching only (the redirect lives elsewhere). */
function stripTrailingSlash(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

/**
 * Express leaves req.path percent-encoded, so a Hebrew category slug arrives as
 * "/category/%D7%9B%D7%9C%D7%9C%D7%99" and never matched a DB row. Decode for
 * matching; a malformed sequence keeps the raw path.
 */
function decodePath(pathname: string): string {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
}

function matchArticleSlug(pathname: string): string | null {
  const match = pathname.match(/^\/article\/([^/]+)$/);
  return match ? match[1] : null;
}

export function matchTarotCardSlug(pathname: string): string | null {
  const match = pathname.match(/^\/tarot\/card\/([^/]+)$/);
  return match ? match[1] : null;
}

/** /book/<slug> */
export function matchBookSlug(pathname: string): string | null {
  const match = pathname.match(/^\/book\/([^/]+)$/);
  return match ? match[1] : null;
}
/** /book/<book>/<chapter-or-material slug> */
export function matchBookChapter(pathname: string): { book: string; slug: string } | null {
  const match = pathname.match(/^\/book\/([^/]+)\/([^/]+)$/);
  return match ? { book: match[1], slug: match[2] } : null;
}

/** /event/<slug> */
export function matchEventSlug(pathname: string): string | null {
  const match = pathname.match(/^\/event\/([^/]+)$/);
  return match ? match[1] : null;
}

async function eventsSectionVisible(): Promise<boolean> {
  try {
    const s = await getSiteSettings();
    return !!(s as { eventsVisible?: boolean }).eventsVisible;
  } catch {
    return false;
  }
}

const EVENTS_SEO: SeoData = {
  title: "אירועים – דרך הרוח",
  description: "סדנאות, מפגשים והרצאות של שיטת דרך הרוח — קרובים ושהיו.",
  ogTitle: "אירועים – דרך הרוח",
  ogDescription: "סדנאות, מפגשים והרצאות של שיטת דרך הרוח — קרובים ושהיו.",
  ogUrl: `${SITE_URL_PRODUCTION}/events`,
  ogType: "website",
  ogLocale: "he_IL",
  canonicalUrl: `${SITE_URL_PRODUCTION}/events`,
};

/** דף האירועים — null (404) כשהמדור כבוי. */
export async function resolveEventsIndexSeo(): Promise<SeoData | null> {
  return (await eventsSectionVisible()) ? EVENTS_SEO : null;
}

/** דף אירוע — מפורסם, והמדור דלוק. */
export async function resolveEventSeo(slug: string): Promise<SeoData | null> {
  if (!(await eventsSectionVisible())) return null;
  const e = await getEventBySlug(slug);
  if (!e || !e.published) return null;
  const url = `${SITE_URL_PRODUCTION}/event/${encodeURIComponent(e.slug)}`;
  const title = `${e.title} – אירועים – דרך הרוח`;
  const description = htmlToDescription(e.description) || `${e.title} — ${e.isOnline ? "אונליין" : e.location || "אירוע"} של שיטת דרך הרוח.`;
  const image = toAbsoluteImageUrl(e.coverImage);
  return {
    title, description, ogTitle: e.title, ogDescription: description, ogImage: image,
    ogImageAlt: image ? e.title : undefined, ogUrl: url, ogType: "website", ogLocale: "he_IL", canonicalUrl: url,
    jsonLd: [
      eventLd({
        name: e.title, url, description, image,
        startDate: new Date(e.startsAt).toISOString(), endDate: e.endsAt ? new Date(e.endsAt).toISOString() : undefined,
        location: e.location, isOnline: e.isOnline, registrationUrl: e.registrationUrl || undefined, price: e.price || undefined,
      }),
      breadcrumbLd([
        { name: "דרך הרוח", url: SITE_URL_PRODUCTION },
        { name: "אירועים", url: `${SITE_URL_PRODUCTION}/events` },
        { name: e.title, url },
      ]),
    ],
  };
}

/** /teacher/<slug> */
export function matchTeacherSlug(pathname: string): string | null {
  const match = pathname.match(/^\/teacher\/([^/]+)$/);
  return match ? match[1] : null;
}

/** HTML → טקסט קצר ל-meta description. */
export function htmlToDescription(html: string | null | undefined, max = 160): string {
  const text = (html ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;:!?…])/g, "$1")
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf(" "), 80)).trim() + "…";
}

function matchCategorySlug(pathname: string): string | null {
  const match = pathname.match(/^\/category\/([^/]+)$/);
  return match ? match[1] : null;
}

// ─── SEO Data Resolvers ─────────────────────────────────────────────────────

async function resolveArticleSeo(slug: string): Promise<SeoData | null> {
  const article = await getArticleBySlug(slug);
  if (!article || !article.published) return null;

  const articleUrl = `${SITE_URL_PRODUCTION}/article/${article.slug}`;
  const title = `${article.title} – דרך הרוח`;
  const description = article.excerpt || `מאמר מאת ${article.authorName || AUTHOR_NAME} בנושא ${article.category}`;
  const image = toAbsoluteImageUrl(article.coverImage);

  // Human-readable category name for the breadcrumb (article.category is a slug).
  const category = await getCategoryBySlug(article.category).catch(() => null);
  const categoryName = category?.name || article.category;
  const categoryUrl = `${SITE_URL_PRODUCTION}/category/${encodeURIComponent(article.category)}`;

  return {
    title,
    description,
    ogTitle: article.title,
    ogDescription: description,
    ogImage: image,
    ogImageAlt: image ? article.title : undefined,
    ogUrl: articleUrl,
    ogType: "article",
    ogLocale: "he_IL",
    canonicalUrl: articleUrl,
    articleMeta: {
      publishedTime: toIsoDateTime(article.createdAt),
      modifiedTime: toIsoDateTime(article.updatedAt || article.createdAt),
      author: article.authorName || AUTHOR_NAME,
      section: categoryName,
    },
    jsonLd: [
      articleLd({
        title: article.title,
        url: articleUrl,
        description,
        image,
        authorName: article.authorName,
        datePublished: toIsoDateTime(article.createdAt),
        dateModified: toIsoDateTime(article.updatedAt || article.createdAt),
      }),
      breadcrumbLd([
        { name: "דרך הרוח", url: SITE_URL_PRODUCTION },
        { name: categoryName, url: categoryUrl },
        { name: article.title, url: articleUrl },
      ]),
    ],
  };
}

/** ISO-8601 timestamp for schema.org date fields; undefined if unparseable. */
/** דף ספר — null כשאין ספר כזה או שהוא עדיין מוסתר (404 + noindex). */
export async function resolveBookSeo(slug: string): Promise<SeoData | null> {
  const book = await getBookBySlug(slug);
  if (!book || !book.visible) return null;
  const url = `${SITE_URL_PRODUCTION}/book/${encodeURIComponent(book.slug)}`;
  const status = BOOK_STATUS_LABELS[book.status] ?? "";
  const title = `${book.title}${book.subtitle ? ` — ${book.subtitle}` : ""} – דרך הרוח`;
  const description =
    htmlToDescription(book.blurb) || book.subtitle || `${book.title} — ספר מאת יונתן בן חנן (${status}).`;
  const image = toAbsoluteImageUrl(book.coverImage);
  const links = book.status === "available" ? parsePurchaseLinks(book.purchaseLinks) : [];
  return {
    title,
    description,
    ogTitle: book.title,
    ogDescription: description,
    ogImage: image,
    ogImageAlt: image ? `כריכת הספר ${book.title}` : undefined,
    ogUrl: url,
    ogType: "book",
    ogLocale: "he_IL",
    canonicalUrl: url,
    jsonLd: [
      bookLd({
        title: book.title, url, description, image, authorName: "יונתן בן חנן",
        isbn: book.isbn, publisher: book.publisher,
        offers: links.map((l) => ({ url: l.url, label: l.label })),
      }),
      breadcrumbLd([
        { name: "דרך הרוח", url: SITE_URL_PRODUCTION },
        { name: "ספרים", url: `${SITE_URL_PRODUCTION}/books` },
        { name: book.title, url },
      ]),
    ],
  };
}

/** דף מורה — null כשאין / מוסתר. Person JSON-LD; המייל המוסתר לעולם לא נכנס ל-head. */
export async function resolveTeacherSeo(slug: string): Promise<SeoData | null> {
  const t = await getTeacherBySlug(slug);
  if (!t || !t.visible) return null;
  const url = `${SITE_URL_PRODUCTION}/teacher/${encodeURIComponent(t.slug)}`;
  const title = `${t.name} – מורים בשיטה – דרך הרוח`;
  const description = t.tagline || htmlToDescription(t.bio) || `${t.name} — ${t.isFounder ? "מייסד" : "מורה"} בשיטת דרך הרוח${t.area ? `, ${t.area}` : ""}.`;
  const image = toAbsoluteImageUrl(t.photo);
  return {
    title, description, ogTitle: t.name, ogDescription: description, ogImage: image,
    ogImageAlt: image ? t.name : undefined, ogUrl: url, ogType: "profile", ogLocale: "he_IL", canonicalUrl: url,
    jsonLd: [
      personLd({ name: t.name, url, description, image, jobTitle: t.isFounder ? "מייסד שיטת דרך הרוח" : "מורה בשיטת דרך הרוח", sameAs: t.website ? [t.website] : [] }),
      breadcrumbLd([
        { name: "דרך הרוח", url: SITE_URL_PRODUCTION },
        { name: "מורים בשיטה", url: `${SITE_URL_PRODUCTION}/teachers` },
        { name: t.name, url },
      ]),
    ],
  };
}

/** פרק לדוגמה / חומר עזר — חייב להיות מפורסם, משויך לספר הזה, והספר גלוי. */
export async function resolveBookChapterSeo(bookSlug: string, slug: string): Promise<SeoData | null> {
  const book = await getBookBySlug(bookSlug);
  if (!book || !book.visible) return null;
  const article = await getArticleBySlug(slug);
  if (!article || !article.published || article.bookId !== book.id) return null;
  const bookUrl = `${SITE_URL_PRODUCTION}/book/${encodeURIComponent(book.slug)}`;
  const url = `${bookUrl}/${encodeURIComponent(article.slug)}`;
  const what = article.chapterLabel || (article.bookRole === "material" ? "חומר עזר" : "פרק לדוגמה");
  const title = `${article.title} – ${book.title} – דרך הרוח`;
  const description = article.excerpt || `${what} מתוך הספר "${book.title}" מאת יונתן בן חנן.`;
  const image = toAbsoluteImageUrl(article.coverImage) ?? toAbsoluteImageUrl(book.coverImage);
  return {
    title,
    description,
    ogTitle: article.title,
    ogDescription: description,
    ogImage: image,
    ogImageAlt: image ? article.title : undefined,
    ogUrl: url,
    ogType: "article",
    ogLocale: "he_IL",
    canonicalUrl: url,
    articleMeta: {
      publishedTime: toIsoDateTime(article.createdAt),
      modifiedTime: toIsoDateTime(article.updatedAt || article.createdAt),
      author: "יונתן בן חנן",
      section: book.title,
    },
    jsonLd: [
      articleLd({
        title: article.title, url, description, image, authorName: "יונתן בן חנן",
        datePublished: toIsoDateTime(article.createdAt),
        dateModified: toIsoDateTime(article.updatedAt || article.createdAt),
      }),
      breadcrumbLd([
        { name: "דרך הרוח", url: SITE_URL_PRODUCTION },
        { name: "ספרים", url: `${SITE_URL_PRODUCTION}/books` },
        { name: book.title, url: bookUrl },
        { name: article.title, url },
      ]),
    ],
  };
}

function toIsoDateTime(date: Date | string | null | undefined): string | undefined {
  if (!date) return undefined;
  const d = typeof date === "string" ? new Date(date) : date;
  const t = d.getTime();
  return Number.isNaN(t) ? undefined : d.toISOString();
}


/** /article/<slug> של פרק/חומר עזר → הכתובת תחת הספר (null למאמר רגיל / לא קיים). */
async function bookUrlForArticle(slug: string): Promise<string | null> {
  const article = await getArticleBySlug(slug);
  if (!article || article.bookId == null) return null;
  const book = await getBookById(article.bookId);
  if (!book) return null;
  return `/book/${encodeURIComponent(book.slug)}/${encodeURIComponent(article.slug)}`;
}

// ─── Middleware ──────────────────────────────────────────────────────────────

/**
 * SEO middleware — injects page-specific meta tags into index.html.
 * Only processes GET requests to public-facing routes.
 * Falls through silently if no SEO data is found (SPA handles 404).
 */
export async function seoMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  // Only process GET requests to non-API routes
  if (req.method !== "GET" || req.path.startsWith("/api/")) {
    return next();
  }

  const pathname = decodePath(stripTrailingSlash(req.path));

  // Admin pages and uploads: client-rendered / served elsewhere, nothing to resolve.
  if (pathname.startsWith("/admin") || pathname.startsWith("/uploads")) {
    return next();
  }

  const articleSlug = matchArticleSlug(pathname);
  const categorySlug = matchCategorySlug(pathname);
  const tarotCardSlug = matchTarotCardSlug(pathname);
  const bookSlug = matchBookSlug(pathname);
  const bookChapter = matchBookChapter(pathname);
  const teacherSlug = matchTeacherSlug(pathname);
  const eventSlug = matchEventSlug(pathname);
  const isEventsIndex = pathname === "/events";
  const isDynamic = Boolean(articleSlug || categorySlug || tarotCardSlug || bookSlug || bookChapter || teacherSlug || eventSlug || isEventsIndex);

  // Files with extensions (.js, .css, .png…): a real file is served by the static
  // layer before the SSR handler runs, so whatever reaches the renderer with a
  // dot in its path does not exist. (A slug may legitimately contain a dot, so
  // dynamic routes are resolved against the DB instead.)
  if (!isDynamic && pathname.includes(".")) {
    (req as any).seoData = NOT_FOUND_SEO;
    (req as any).pageStatus = 404;
    return next();
  }

  let seo: SeoData | null = null;
  // Dynamic routes: null from the resolver means the page does not exist.
  let dynamicMiss = false;
  // Unknown top-level path: not static, not dynamic, not a profile.
  let unknownPath = false;

  try {
    if (pathname === "/derech") {
      seo = await resolveDerechSeo();
    } else if (STATIC_ROUTE_SEO[pathname]) {
      seo = STATIC_ROUTE_SEO[pathname];
    } else if (tarotCardSlug) {
      seo = await resolveTarotCardSeo(tarotCardSlug);
      dynamicMiss = seo === null;
    } else if (bookSlug) {
      seo = await resolveBookSeo(bookSlug);
      dynamicMiss = seo === null;
    } else if (bookChapter) {
      seo = await resolveBookChapterSeo(bookChapter.book, bookChapter.slug);
      dynamicMiss = seo === null;
    } else if (teacherSlug) {
      seo = await resolveTeacherSeo(teacherSlug);
      dynamicMiss = seo === null;
    } else if (isEventsIndex) {
      seo = await resolveEventsIndexSeo();
      dynamicMiss = seo === null;
    } else if (eventSlug) {
      seo = await resolveEventSeo(eventSlug);
      dynamicMiss = seo === null;
    } else if (articleSlug) {
      // A chapter / companion material lives under its book: one canonical URL.
      const bookHome = await bookUrlForArticle(articleSlug);
      if (bookHome) {
        res.redirect(301, bookHome);
        return;
      }
      seo = await resolveArticleSeo(articleSlug);
      dynamicMiss = seo === null;
      // A renamed article: once the old slug no longer resolves, send readers
      // (and Google) to the new URL instead of a 404.
      const renamed = dynamicMiss ? legacyArticleSlugTarget(articleSlug) : null;
      if (renamed) {
        res.redirect(301, `/article/${encodeURIComponent(renamed)}`);
        return;
      }
      // An article that was archived off the server (site pivot, 2026-10-17): keep the
      // old URL alive as a 301 to the method page instead of a dead 404.
      if (dynamicMiss && isRetiredArticle(articleSlug)) {
        res.redirect(301, RETIRED_ARTICLE_TARGET);
        return;
      }
    } else if (categorySlug) {
      // הקטגוריות הפכו לטקסונומיית ארכיון (site-pivot-books): הספרים הם הקטגוריות.
      res.redirect(301, "/books");
      return;
    } else if (!STATIC_PUBLIC_PATHS.has(pathname) && !isProfilePath(pathname)) {
      unknownPath = true;
    }
    // Home, about, contact, profile — fall back to DEFAULT_SEO below.
  } catch (err) {
    // A DB hiccup must not turn a live page into a 404 — fall back to 200.
    console.warn("[SEO] Error resolving SEO data:", err);
    dynamicMiss = false;
  }

  const notFound = dynamicMiss || unknownPath;

  // Attach resolved SEO data + HTTP status to the request for downstream use
  (req as any).seoData = notFound ? NOT_FOUND_SEO : seo || DEFAULT_SEO;
  (req as any).pageStatus = notFound ? 404 : 200;

  next();
}

/**
 * HTTP status the SSR handlers should send for this request: 404 when
 * seoMiddleware found no such page, 200 otherwise (also when the middleware did
 * not run, e.g. admin pages).
 */
export function pageStatus(req: Request): number {
  return (req as any).pageStatus === 404 ? 404 : 200;
}

/**
 * Takes raw HTML and injects the SEO data that was resolved by seoMiddleware.
 * Used by both dev (Vite) and production (static) serving flows.
 */
export function applySeoToHtml(html: string, req: Request): string {
  const seo: SeoData = (req as any).seoData || DEFAULT_SEO;
  return injectMetaTags(html, seo);
}