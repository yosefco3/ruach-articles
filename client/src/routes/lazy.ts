import { lazy } from "react";

// ── Public pages ──────────────────────────────────────────
export const LazyHome = lazy(() => import("../pages/Home"));
export const LazyArticlePage = lazy(() => import("../pages/ArticlePage"));
export const LazyBooksIndex = lazy(() => import("../pages/BooksIndex"));
export const LazyBookPage = lazy(() => import("../pages/BookPage"));
export const LazyTeachersIndex = lazy(() => import("../pages/TeachersIndex"));
export const LazyTeacherPage = lazy(() => import("../pages/TeacherPage"));
export const LazyMyTeacherProfile = lazy(() => import("../pages/MyTeacherProfile"));
export const LazyEventsIndex = lazy(() => import("../pages/EventsIndex"));
export const LazyEventPage = lazy(() => import("../pages/EventPage"));
export const LazyAbout = lazy(() => import("../pages/About"));
export const LazyDerech = lazy(() => import("../pages/Derech"));
export const LazyContact = lazy(() => import("../pages/Contact"));
export const LazyAccessibility = lazy(() => import("../pages/Accessibility"));
export const LazyPrivacy = lazy(() => import("../pages/Privacy"));
export const LazyTerms = lazy(() => import("../pages/Terms"));
export const LazyUnsubscribe = lazy(() => import("../pages/Unsubscribe"));
export const LazyUserProfile = lazy(() => import("../pages/UserProfile"));
export const LazyIChing = lazy(() => import("../pages/IChingReading"));
export const LazyTarot = lazy(() => import("../pages/TarotReading"));
export const LazyTarotDeck = lazy(() => import("../pages/TarotDeckGallery"));
export const LazyTarotCard = lazy(() => import("../pages/TarotCardPage"));
export const LazyTarotGuide = lazy(() => import("../pages/TarotGuide"));
export const LazyConstellation = lazy(() => import("../pages/ConstellationIntro"));
export const LazyConstellationTable = lazy(() => import("../pages/ConstellationTable"));
export const LazyConstellationSession = lazy(() => import("../pages/ConstellationSession"));
export const LazyConstellationDeck = lazy(() => import("../pages/ConstellationDeck"));
export const LazyRikma = lazy(() => import("../pages/Rikma"));
export const LazyRikmaSession = lazy(() => import("../pages/RikmaSession"));

// ── Admin pages (separate chunk) ──────────────────────────
export const LazyAdminPage = lazy(() => import("../pages/AdminPage"));
export const LazyAdminArticleForm = lazy(() => import("../pages/AdminArticleForm"));
export const LazyAdminArticleOrder = lazy(() => import("../pages/AdminArticleOrder"));
export const LazyAdminCategories = lazy(() => import("../pages/AdminCategories"));
export const LazyAdminNewsletter = lazy(() => import("../pages/AdminNewsletter"));
export const LazyAdminSettings = lazy(() => import("../pages/AdminSettings"));
export const LazyAdminUsers = lazy(() => import("../pages/AdminUsers"));
export const LazyAdminIChing = lazy(() => import("../pages/AdminIChing"));
export const LazyAdminTarot = lazy(() => import("../pages/AdminTarot"));
export const LazyAdminDerech = lazy(() => import("../pages/AdminDerech"));
export const LazyAdminBooks = lazy(() => import("../pages/AdminBooks"));
export const LazyAdminTeachers = lazy(() => import("../pages/AdminTeachers"));
export const LazyAdminEvents = lazy(() => import("../pages/AdminEvents"));