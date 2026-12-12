import {
  boolean,
  int,
  mediumtext,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  unique,
  varchar,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  guestPostApproved: boolean("guestPostApproved").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const articles = mysqlTable("articles", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 512 }).notNull(),
  slug: varchar("slug", { length: 256 }).notNull().unique(),
  // mediumtext (16MB): מאמרי HTML מה-RTE עוברים בקלות את גבול ה-64KB של text
  excerpt: mediumtext("excerpt"),
  body: mediumtext("body").notNull(),
  coverImage: varchar("coverImage", { length: 1024 }),
  category: varchar("category", { length: 128 }).notNull(),
  tags: varchar("tags", { length: 512 }).default(""),
  authorId: int("authorId").notNull(),
  published: boolean("published").default(false).notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  // ── פרק לדוגמה (site-pivot-books): שיוך לספר. null = מאמר רגיל (של מורה). ──
  bookId: int("bookId"), // → books.id
  // chapter = פרק לדוגמה · material = חומר עזר לספר (תרגיל, סרטון, דיאגרמה…)
  bookRole: mysqlEnum("bookRole", ["chapter", "material"]).default("chapter").notNull(),
  chapterNo: int("chapterNo"), // סדר הפרקים/החומרים בתוך הספר
  chapterLabel: varchar("chapterLabel", { length: 128 }).default("").notNull(), // "פרק 2", "תרגיל", "סרטון"…
  // ── מאמר של מורה בשיטה: הציר השני (לצד ספר). null = של המייסד/האתר. ──
  teacherId: int("teacherId"), // → teachers.id
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Article = typeof articles.$inferSelect;
export type InsertArticle = typeof articles.$inferInsert;

export const comments = mysqlTable("comments", {
  id: int("id").autoincrement().primaryKey(),
  articleId: int("articleId").notNull(),
  userId: int("userId").notNull(),
  body: text("body").notNull(),
  parentCommentId: int("parentCommentId"), // for nested replies
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Comment = typeof comments.$inferSelect;
export type InsertComment = typeof comments.$inferInsert;

export const attachments = mysqlTable("attachments", {
  id: int("id").autoincrement().primaryKey(),
  articleId: int("articleId").notNull(),
  fileName: varchar("fileName", { length: 512 }).notNull(),
  fileUrl: varchar("fileUrl", { length: 1024 }).notNull(),
  fileSize: int("fileSize").notNull(), // in bytes
  uploadedAt: timestamp("uploadedAt").defaultNow().notNull(),
});

export type Attachment = typeof attachments.$inferSelect;
export type InsertAttachment = typeof attachments.$inferInsert;

export const siteSettings = mysqlTable("siteSettings", {
  id: int("id").autoincrement().primaryKey(),
  siteTitle: varchar("siteTitle", { length: 256 }).default("דרך הרוח").notNull(),
  heroSubtitle: varchar("heroSubtitle", { length: 512 }).default("הנבואה הטבעית").notNull(),
  contactEmail: varchar("contactEmail", { length: 320 }),
  // דף האירועים + קישור בניווט מוצגים רק כשדלוק (site-pivot-books; כבוי כברירת מחדל).
  eventsVisible: boolean("eventsVisible").default(false).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type SiteSettings = typeof siteSettings.$inferSelect;
export type InsertSiteSettings = typeof siteSettings.$inferInsert;

export const guestPosts = mysqlTable("guestPosts", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 512 }).notNull(),
  authorName: varchar("authorName", { length: 256 }).notNull(),
  authorEmail: varchar("authorEmail", { length: 320 }).notNull(),
  body: mediumtext("body").notNull(), // כמו articles.body — מאמר אורח מלא

  category: varchar("category", { length: 128 }).notNull(),
  status: mysqlEnum("status", ["pending", "approved", "rejected"]).default("pending").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type GuestPost = typeof guestPosts.$inferSelect;
export type InsertGuestPost = typeof guestPosts.$inferInsert;

export const likes = mysqlTable("likes", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  articleId: int("articleId"), // null if liking a comment
  commentId: int("commentId"), // null if liking an article
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Like = typeof likes.$inferSelect;
export type InsertLike = typeof likes.$inferInsert;

export const userProfiles = mysqlTable("userProfiles", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  bio: text("bio"),
  joinedAt: timestamp("joinedAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type UserProfile = typeof userProfiles.$inferSelect;
export type InsertUserProfile = typeof userProfiles.$inferInsert;

export const aboutPage = mysqlTable("aboutPage", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 256 }).default("אודות").notNull(),
  content: text("content").notNull(),
  imageUrl: varchar("imageUrl", { length: 1024 }),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type AboutPage = typeof aboutPage.$inferSelect;
export type InsertAboutPage = typeof aboutPage.$inferInsert;

// דף "דרך הרוח" (/derech) — תוכן מובנה כ-JSON (ראו shared/derech.ts לצורת התוכן).
export const derechPage = mysqlTable("derechPage", {
  id: int("id").autoincrement().primaryKey(),
  content: mediumtext("content"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type DerechPage = typeof derechPage.$inferSelect;
export type InsertDerechPage = typeof derechPage.$inferInsert;

export const categories = mysqlTable("categories", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 128 }).notNull().unique(),
  slug: varchar("slug", { length: 128 }).notNull().unique(),
  description: varchar("description", { length: 512 }),
  color: varchar("color", { length: 32 }).default("#8B6914"),
  coverImage: varchar("coverImage", { length: 1024 }),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Category = typeof categories.$inferSelect;
export type InsertCategory = typeof categories.$inferInsert;

export const newsletterSubscribers = mysqlTable("newsletterSubscribers", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  name: varchar("name", { length: 256 }),
  active: boolean("active").default(true).notNull(),
  // מה עניין את הנרשם (site-pivot-books): "" = כללי, "book:<slug>" = "עדכנו אותי כשהספר יוצא".
  interest: varchar("interest", { length: 64 }).default("").notNull(),
  subscribedAt: timestamp("subscribedAt").defaultNow().notNull(),
});

export type NewsletterSubscriber = typeof newsletterSubscribers.$inferSelect;
export type InsertNewsletterSubscriber = typeof newsletterSubscribers.$inferInsert;

export const featuredArticle = mysqlTable("featuredArticle", {
  id: int("id").autoincrement().primaryKey(),
  articleId: int("articleId").notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type FeaturedArticle = typeof featuredArticle.$inferSelect;
export type InsertFeaturedArticle = typeof featuredArticle.$inferInsert;

// ── I Ching ─────────────────────────────────────────────
// טקסט פירוש בלבד. המבנה (טריגרמות/הקסגרמות/lookup) חי ב-shared/iching.

// 3 אזורי העריכה של מסך האדמין (ראה STYLE_GUIDE.md). הכותרת (שם+מבנה טריגרמות)
// נגזרת מ-shared/iching ואינה נשמרת כאן.
export const ichingHexagramText = mysqlTable("ichingHexagramText", {
  number: int("number").primaryKey(), // 1..64, תואם King Wen ב-shared
  name: varchar("name", { length: 128 }).default("").notNull(), // override לשם המנוקד; ריק = ברירת המחדל מ-shared
  trigramExplanation: text("trigramExplanation").notNull(), // "הטריגרמות" — ניתוח שתי הטריגרמות
  interpretation: text("interpretation").notNull(), // "פירוש ההקסגרמה" — HTML עשיר (מסרים מרכזיים ככותרות + יישום מעשי)
  // "קווים משתנים" — טקסט אופציונלי לכל קו, קו 1 = הקו התחתון (תואם reading.changing)
  line1: text("line1").default("").notNull(),
  line2: text("line2").default("").notNull(),
  line3: text("line3").default("").notNull(),
  line4: text("line4").default("").notNull(),
  line5: text("line5").default("").notNull(),
  line6: text("line6").default("").notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type IchingHexagramText = typeof ichingHexagramText.$inferSelect;
export type InsertIchingHexagramText = typeof ichingHexagramText.$inferInsert;

export const ichingTrigramText = mysqlTable("ichingTrigramText", {
  trigramKey: varchar("trigramKey", { length: 16 }).primaryKey(), // qian, kun, ...
  name: varchar("name", { length: 64 }).default("").notNull(), // override לשם; ריק = ברירת המחדל מ-shared
  element: varchar("element", { length: 64 }).default("").notNull(), // override ליסוד (אֵשׁ/מַיִם…); מזין גם את תווית היחס
  attr: varchar("attr", { length: 128 }).default("").notNull(), // override לתכונה
  description: text("description").notNull(), // HTML עשיר (TipTap) — נערך ב-RichTextEditor כמו interpretation
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type IchingTrigramText = typeof ichingTrigramText.$inferSelect;
export type InsertIchingTrigramText = typeof ichingTrigramText.$inferInsert;

// ברירות המחדל זהות לאב-טיפוס.
export const ichingIntro = mysqlTable("ichingIntro", {
  id: int("id").autoincrement().primaryKey(), // singleton
  articleHtml: text("articleHtml").notNull(), // המאמר הקצר בראש הדף (HTML מ-TipTap)
  questionPrompt: varchar("questionPrompt", { length: 512 })
    .default("מה ברצונך לשאול?")
    .notNull(),
  questionHint: varchar("questionHint", { length: 512 })
    .default("השאלה אישית ואינה נשמרת בשום מקום.")
    .notNull(),
  buttonLabel: varchar("buttonLabel", { length: 128 })
    .default("הַטֵּל אֶת הַמַּטְבְּעוֹת")
    .notNull(),
  // שכלול ניסוח השאלה לפני ההטלה — כיבוי/הדלקה מפאנל האדמין.
  refineEnabled: boolean("refineEnabled").default(true).notNull(),
  // פירוש ה-AI המותאם-אישית (וכל קריאות ה-AI) — מתג ראשי מפאנל האדמין. כבוי כברירת מחדל.
  aiEnabled: boolean("aiEnabled").default(false).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type IchingIntro = typeof ichingIntro.$inferSelect;
export type InsertIchingIntro = typeof ichingIntro.$inferInsert;

// מונה שימושי AI חודשיים לכל משתמש. שומר *רק* מונה — לעולם לא שאלה/תשובה.
export const ichingAiUsage = mysqlTable(
  "ichingAiUsage",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(), // → users.id
    monthYear: varchar("monthYear", { length: 7 }).notNull(), // "YYYY-MM"
    usageCount: int("usageCount").default(0).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (t) => ({
    // המפתח שמאפשר upsert אטומי (ON DUPLICATE KEY) ב-increment — צעד 03.
    uniqUserMonth: unique("uniq_iching_usage_user_month").on(t.userId, t.monthYear),
  }),
);

export type IchingAiUsage = typeof ichingAiUsage.$inferSelect;
export type InsertIchingAiUsage = typeof ichingAiUsage.$inferInsert;

// ── Tarot ───────────────────────────────────────────────
// טקסט פירוש בלבד. המבנה (78 הקלפים, מנוע השליפה) חי ב-shared/tarot.
// לעולם לא נשמרות קריאות/שאלות/תשובות — רק טקסט ערוך + מונה AI.

export const tarotCardText = mysqlTable("tarotCardText", {
  cardId: varchar("cardId", { length: 16 }).primaryKey(), // "major-00" | "pents-queen" — תואם shared/tarot
  name: varchar("name", { length: 128 }).default("").notNull(), // override לשם; ריק = ברירת המחדל מ-shared
  summary: varchar("summary", { length: 512 }).default("").notNull(), // שורת מהות קצרה
  interpretation: mediumtext("interpretation").notNull(), // פירוש מלא — HTML עשיר (TipTap)
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type TarotCardText = typeof tarotCardText.$inferSelect;
export type InsertTarotCardText = typeof tarotCardText.$inferInsert;

export const tarotIntro = mysqlTable("tarotIntro", {
  id: int("id").autoincrement().primaryKey(), // singleton
  articleHtml: mediumtext("articleHtml").notNull(), // המאמר הקצר בראש הדף (HTML מ-TipTap)
  questionPrompt: varchar("questionPrompt", { length: 512 })
    .default("מה השאלה שמעסיקה אותך?")
    .notNull(),
  questionHint: varchar("questionHint", { length: 512 })
    .default("השאלה אישית ואינה נשמרת בשום מקום.")
    .notNull(),
  buttonLabel: varchar("buttonLabel", { length: 128 })
    .default("עַרְבְּבוּ וְשִׁלְפוּ קְלָפִים")
    .notNull(),
  // פירוש ה-AI המותאם-אישית — מתג ראשי מפאנל האדמין. כבוי כברירת מחדל.
  aiEnabled: boolean("aiEnabled").default(false).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type TarotIntro = typeof tarotIntro.$inferSelect;
export type InsertTarotIntro = typeof tarotIntro.$inferInsert;

// מונה שימושי AI חודשיים לכל משתמש — מכסה *נפרדת* מהאי-צ'ינג (החלטת 2026-09-09).
// שומר *רק* מונה — לעולם לא שאלה/תשובה.
export const tarotAiUsage = mysqlTable(
  "tarotAiUsage",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(), // → users.id
    monthYear: varchar("monthYear", { length: 7 }).notNull(), // "YYYY-MM"
    usageCount: int("usageCount").default(0).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (t) => ({
    uniqUserMonth: unique("uniq_tarot_usage_user_month").on(t.userId, t.monthYear),
  }),
);
export type TarotAiUsage = typeof tarotAiUsage.$inferSelect;
export type InsertTarotAiUsage = typeof tarotAiUsage.$inferInsert;

/** מונה פירושי ה-AI של "השדה" לכל משתמש בחודש. הסשן עצמו לא מגיע לשרת. */
export const constellationAiUsage = mysqlTable(
  "constellationAiUsage",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(), // → users.id
    monthYear: varchar("monthYear", { length: 7 }).notNull(), // "YYYY-MM"
    usageCount: int("usageCount").default(0).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (t) => ({
    uniqUserMonth: unique("uniq_constellation_usage_user_month").on(t.userId, t.monthYear),
  }),
);

// ── ספרים (site-pivot-books, 2026-10-17) ──
// הספרים הם "הקטגוריות" של האתר החדש. פרקים לדוגמה = שורות ב-articles עם bookId.
// המבנה בלבד; ההיגיון הטהור (סטטוסים, קישורי רכישה, תוכן עניינים) ב-shared/books.ts.
export const books = mysqlTable("books", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 128 }).notNull().unique(),
  title: varchar("title", { length: 256 }).notNull(),
  subtitle: varchar("subtitle", { length: 512 }).default("").notNull(),
  // תקציר הספר — HTML מה-RTE (מתוך תקציר-הספר.md)
  blurb: mediumtext("blurb"),
  coverImage: varchar("coverImage", { length: 1024 }),
  // writing = בכתיבה · coming_soon = בקרוב (בבדיקת הוצאות) · available = זמין לרכישה
  status: mysqlEnum("status", ["writing", "coming_soon", "available"]).default("writing").notNull(),
  // ספר נראה בציבור רק אחרי שהאדמין סימן אותו — מאפשר למלא תוכן בפרודקשן בשקט.
  visible: boolean("visible").default(false).notNull(),
  publisher: varchar("publisher", { length: 256 }).default("").notNull(),
  // JSON: PurchaseLink[] (shared/books.ts) — הוצאה ↔ בוקפוד/"עברית" הם נתונים, לא קוד.
  purchaseLinks: text("purchaseLinks"),
  // JSON: string[] — תוכן העניינים להצגה (לא פרקים לדוגמה; אלה ב-articles).
  tocJson: text("tocJson"),
  year: int("year"),
  pages: int("pages"),
  isbn: varchar("isbn", { length: 32 }).default("").notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type Book = typeof books.$inferSelect;
export type InsertBook = typeof books.$inferInsert;

// ── מורים בשיטה (site-pivot-books, 2026-10-17) ──
// מורה = פרופיל ציבורי עם דף אישי ומאמרים. userId מקשר לחשבון גוגל (אופציונלי): מורה מקושר
// כותב ומפרסם בעצמו. לא תפקיד ב-users.role — ההתחברות דורסת את התפקיד בכל כניסה.
export const teachers = mysqlTable("teachers", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 128 }).notNull().unique(),
  name: varchar("name", { length: 256 }).notNull(),
  photo: varchar("photo", { length: 1024 }),
  tagline: varchar("tagline", { length: 512 }).default("").notNull(), // שורה אחת מתחת לשם
  area: varchar("area", { length: 256 }).default("").notNull(), // אזור/עיר
  formats: varchar("formats", { length: 256 }).default("").notNull(), // "פרטני, קבוצתי, אונליין"
  bio: mediumtext("bio"), // HTML מה-RTE
  quote: text("quote"),
  website: varchar("website", { length: 1024 }).default("").notNull(),
  publicEmail: varchar("publicEmail", { length: 320 }).default("").notNull(), // מוצג רק אם המורה ביקש
  phone: varchar("phone", { length: 64 }).default("").notNull(), // מוצג רק אם המורה ביקש
  contactEmail: varchar("contactEmail", { length: 320 }).default("").notNull(), // *מוסתר* — טופס הקשר באתר
  userId: int("userId").unique(), // → users.id (חשבון מקושר)
  isFounder: boolean("isFounder").default(false).notNull(),
  visible: boolean("visible").default(false).notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type Teacher = typeof teachers.$inferSelect;
export type InsertTeacher = typeof teachers.$inferInsert;

// ── אירועים (site-pivot-books, 2026-10-17) — תשתית נסתרת: מוצגת רק כש-siteSettings.eventsVisible דלוק ──
export const events = mysqlTable("events", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 128 }).notNull().unique(),
  title: varchar("title", { length: 256 }).notNull(),
  description: mediumtext("description"), // HTML מה-RTE
  startsAt: timestamp("startsAt").notNull(),
  endsAt: timestamp("endsAt"),
  location: varchar("location", { length: 256 }).default("").notNull(), // "ירושלים, בית X" / ריק לאונליין
  isOnline: boolean("isOnline").default(false).notNull(),
  registrationUrl: varchar("registrationUrl", { length: 1024 }).default("").notNull(),
  price: varchar("price", { length: 64 }).default("").notNull(), // "חינם" / "120 ₪"
  teacherId: int("teacherId"), // → teachers.id (המנחה)
  bookId: int("bookId"), // → books.id (סדנה סביב ספר)
  coverImage: varchar("coverImage", { length: 1024 }),
  published: boolean("published").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type Event = typeof events.$inferSelect;
export type InsertEvent = typeof events.$inferInsert;
