import { router } from "../_core/trpc";
import { systemRouter } from "../_core/systemRouter";
import { contactRouter } from "../contact";
import { createArticlesRouter } from "./articles.router";
import { createCommentsRouter } from "./comments.router";
import { createCategoriesRouter } from "./categories.router";
import { createNewsletterRouter } from "./newsletter.router";
import { createLikesRouter } from "./likes.router";
import { createSettingsRouter } from "./settings.router";
import { createAboutRouter } from "./about.router";
import { createDerechRouter } from "./derech.router";
import { createProfilesRouter } from "./profiles.router";
import { createUsersRouter } from "./users.router";
import { createFeaturedRouter } from "./featured.router";
import { createAuthRouter } from "./auth.router";
import { createIchingRouter } from "./iching.router";
import { createTarotRouter } from "./tarot.router";
import { createBooksRouter } from "./books.router";
import { createTeachersRouter } from "./teachers.router";
import { createEventsRouter } from "./events.router";
import { createConstellationRouter } from "./constellation.router";
import type { RouterDeps } from "./context";

/**
 * Create the main application router with injected dependencies.
 * All domain-specific routers receive deps instead of importing db directly.
 */
export const createAppRouter = (deps: RouterDeps) => router({
  system: systemRouter,
  auth: createAuthRouter(),
  articles: createArticlesRouter(deps),
  comments: createCommentsRouter(deps),
  contact: contactRouter,
  settings: createSettingsRouter(deps),
  about: createAboutRouter(deps),
  derech: createDerechRouter(deps),
  likes: createLikesRouter(deps),
  profiles: createProfilesRouter(deps),
  users: createUsersRouter(deps),
  categories: createCategoriesRouter(deps),
  newsletter: createNewsletterRouter(deps),
  featured: createFeaturedRouter(deps),
  iching: createIchingRouter(deps),
  tarot: createTarotRouter(deps),
  books: createBooksRouter(deps),
  teachers: createTeachersRouter(deps),
  events: createEventsRouter(deps),
  constellation: createConstellationRouter(deps),
});

// Convenience: create with default deps for backward compatibility
import * as db from "../db";
import { sendArticleNewsletter } from "../newsletterEmail";
import { generateIchingInterpretation, evaluateIchingQuestion } from "../ichingAi";
import { generateTarotInterpretation, chooseTarotSpread, generateTarotFollowUp } from "../tarotAi";
import { generateConstellationInterpretation } from "../constellationAi";
import { env } from "../_core/env";
import { CONSTELLATION_VISIBLE } from "@shared/constellation/visibility";

const defaultDeps: RouterDeps = {
  db,
  sendArticleNewsletter,
  generateIchingInterpretation,
  ichingAiMonthlyLimit: env.ICHING_AI_MONTHLY_LIMIT,
  evaluateIchingQuestion,
  refineRatePerHour: env.ICHING_REFINE_RATE_PER_HOUR,
  generateTarotInterpretation,
  tarotAiMonthlyLimit: env.TAROT_AI_MONTHLY_LIMIT,
  chooseTarotSpread,
  spreadRatePerHour: env.TAROT_SPREAD_RATE_PER_HOUR,
  generateTarotFollowUp,
  followUpRatePerHour: env.TAROT_FOLLOWUP_RATE_PER_HOUR,
  readingTokenSecret: env.JWT_SECRET,
  generateConstellationInterpretation,
  constellationAiMonthlyLimit: env.CONSTELLATION_AI_MONTHLY_LIMIT,
  constellationVisible: CONSTELLATION_VISIBLE,
};

export const appRouter = createAppRouter(defaultDeps);
export type AppRouter = typeof appRouter;