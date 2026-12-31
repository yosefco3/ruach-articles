import { Route } from "wouter";
import { CONSTELLATION_VISIBLE } from "@shared/constellation/visibility";
import { RIKMA_VISIBLE } from "@shared/rikma/visibility";
import {
  LazyAbout,
  LazyAccessibility,
  LazyArticlePage,
  LazyBooksIndex,
  LazyBookPage,
  LazyTeachersIndex,
  LazyTeacherPage,
  LazyMyTeacherProfile,
  LazyEventsIndex,
  LazyEventPage,
  LazyDerech,
  LazyConstellation,
  LazyConstellationDeck,
  LazyConstellationSession,
  LazyConstellationTable,
  LazyContact,
  LazyHome,
  LazyIChing,
  LazyTarot,
  LazyTarotCard,
  LazyTarotDeck,
  LazyTarotGuide,
  LazyPrivacy,
  LazyRikma,
  LazyRikmaSession,
  LazyTerms,
  LazyUnsubscribe,
  LazyUserProfile,
} from "./lazy";

/** "השדה": מוסתר כולו כש-CONSTELLATION_VISIBLE כבוי (shared/constellation/visibility.ts). */
const constellationRoutes = [
  <Route key="constellation" path="/constellation" component={LazyConstellation} />,
  <Route key="constellation-deck" path="/constellation/cards" component={LazyConstellationDeck} />,
  <Route key="constellation-session" path="/constellation/session" component={LazyConstellationSession} />,
  <Route key="constellation-table" path="/constellation/table" component={LazyConstellationTable} />,
];

/** "ריקמת הרוח": מוסתר כולו כש-RIKMA_VISIBLE כבוי (shared/rikma/visibility.ts). */
const rikmaRoutes = [
  <Route key="rikma" path="/rikma" component={LazyRikma} />,
  <Route key="rikma-session" path="/rikma/session" component={LazyRikmaSession} />,
];

/**
 * Public route definitions — exported as an array for spreading into Switch.
 */
export const publicRoutes = [
  <Route key="home" path="/" component={LazyHome} />,
  <Route key="article" path="/article/:slug" component={LazyArticlePage} />,
  <Route key="books" path="/books" component={LazyBooksIndex} />,
  <Route key="book" path="/book/:slug" component={LazyBookPage} />,
  <Route key="book-chapter" path="/book/:book/:slug" component={LazyArticlePage} />,
  <Route key="teachers" path="/teachers" component={LazyTeachersIndex} />,
  <Route key="my-teacher-profile" path="/my-teacher-profile" component={LazyMyTeacherProfile} />,
  <Route key="teacher" path="/teacher/:slug" component={LazyTeacherPage} />,
  <Route key="events" path="/events" component={LazyEventsIndex} />,
  <Route key="event" path="/event/:slug" component={LazyEventPage} />,
  <Route key="derech" path="/derech" component={LazyDerech} />,
  <Route key="about" path="/about" component={LazyAbout} />,
  <Route key="contact" path="/contact" component={LazyContact} />,
  <Route key="accessibility" path="/accessibility" component={LazyAccessibility} />,
  <Route key="privacy" path="/privacy" component={LazyPrivacy} />,
  <Route key="terms" path="/terms" component={LazyTerms} />,
  <Route key="unsubscribe" path="/unsubscribe" component={LazyUnsubscribe} />,
  <Route key="profile" path="/profile/:id" component={LazyUserProfile} />,
  <Route key="iching" path="/iching" component={LazyIChing} />,
  <Route key="tarot" path="/tarot" component={LazyTarot} />,
  <Route key="tarot-deck" path="/tarot/deck" component={LazyTarotDeck} />,
  <Route key="tarot-card" path="/tarot/card/:slug" component={LazyTarotCard} />,
  <Route key="tarot-guide" path="/tarot/guide" component={LazyTarotGuide} />,
  ...(CONSTELLATION_VISIBLE ? constellationRoutes : []),
  ...(RIKMA_VISIBLE ? rikmaRoutes : []),
];