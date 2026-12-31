import { Suspense } from "react";
import { Switch, useLocation } from "wouter";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import SiteLayout from "./components/SiteLayout";
import { ScrollToTop } from "./components/ScrollToTop";
import { DashboardLayoutSkeleton } from "./components/DashboardLayoutSkeleton";
import { Route } from "wouter";
import { publicRoutes } from "./routes/public";
import { adminRoutes } from "./routes/admin";
import NotFound from "./pages/NotFound";
import { CONSTELLATION_VISIBLE } from "@shared/constellation/visibility";
import { RIKMA_VISIBLE } from "@shared/rikma/visibility";

/** עמודים שתופסים את כל המסך, בלי הסרגל העליון והפוטר של האתר. */
const FULL_SCREEN_PATHS = [
  ...(CONSTELLATION_VISIBLE
    ? ["/constellation/table", "/constellation/session"]
    : []),
  ...(RIKMA_VISIBLE ? ["/rikma/session"] : []),
];

function Router() {
  const [location] = useLocation();
  const fullScreen = FULL_SCREEN_PATHS.includes(location.toLowerCase().replace(/\/+$/, ""));
  const page = (
    <Suspense fallback={<DashboardLayoutSkeleton />}>
      <Switch>
        {publicRoutes}
        {adminRoutes}
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
  return (
    <>
      <ScrollToTop />
      {fullScreen ? (
        <main id="main" tabIndex={-1} className="outline-none">
          {page}
        </main>
      ) : (
        <SiteLayout>{page}</SiteLayout>
      )}
    </>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <TooltipProvider>
          <Toaster position="top-center" richColors />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;