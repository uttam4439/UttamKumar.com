import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { FEATURE_FLAGS } from './config/features';
import { Home } from './pages/Home';

const Companies = lazy(() => import('./pages/Companies').then((m) => ({ default: m.Companies })));
const CompanyDetails = lazy(() => import('./pages/CompanyDetails'));
const Categories = lazy(() => import('./pages/Categories').then((m) => ({ default: m.Categories })));
const CategoryLanding = lazy(() => import('./pages/CategoryLanding'));
const Jobs = lazy(() => import('./pages/Jobs').then((m) => ({ default: m.Jobs })));
const JobDetails = lazy(() => import('./pages/JobDetails').then((m) => ({ default: m.JobDetails })));
const ActiveOpportunities = lazy(() => import('./pages/ActiveOpportunities'));
const ActiveOpportunityDetailPage = lazy(() => import('./pages/ActiveOpportunityDetailPage'));
const OpportunityDetails = lazy(() => import('./pages/OpportunityDetails'));
const About = lazy(() => import('./pages/About').then((m) => ({ default: m.About })));
const Contact = lazy(() => import('./pages/Contact').then((m) => ({ default: m.Contact })));
const CareerGuard = lazy(() => import('./pages/CareerGuard'));
const NotFound = lazy(() => import('./pages/NotFound'));

function RouteLoadingFallback() {
  return (
    <div
      className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-7xl items-center justify-center px-4 py-16 font-mono text-xs text-[#585E53]"
      aria-live="polite"
    >
      Loading directory view...
    </div>
  );
}

function DiscoverToCompaniesRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/companies${search}`} replace />;
}

function LegacyLiveOpportunityRedirect() {
  const { slug } = useParams<{ slug: string }>();
  return <Navigate to={slug ? `/active-opportunities/${slug}` : '/active-opportunities'} replace />;
}

function ScrollToTopOnPathnameChange() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

export function AppShell() {
  useEffect(() => {
    // Remove static pre-render stylesheet strictly after React commits #root DOM
    document.getElementById('of-prerender-style')?.remove();
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#E5E8CE] text-[#292D29]">
      <ScrollToTopOnPathnameChange />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-[#344B38] focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:font-bold focus:uppercase focus:text-[#F7F7EF] shadow-lg"
      >
        Skip to main content
      </a>

      <Navbar />

      <main id="main-content" className="flex-1">
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/active-opportunities" element={<ActiveOpportunities />} />
            <Route path="/active-opportunities/:slug" element={<ActiveOpportunityDetailPage />} />
            <Route path="/live-opportunities" element={<Navigate to="/active-opportunities" replace />} />
            <Route path="/live-opportunities/:slug" element={<LegacyLiveOpportunityRedirect />} />
            {FEATURE_FLAGS.PUBLIC_JOBS_PAGE ? (
              <>
                <Route path="/jobs" element={<Jobs />} />
                <Route path="/jobs/:id" element={<JobDetails />} />
              </>
            ) : (
              <>
                <Route path="/jobs" element={<Navigate to="/" replace />} />
                <Route path="/jobs/*" element={<Navigate to="/" replace />} />
              </>
            )}
            <Route path="/opportunities/:slug" element={<OpportunityDetails />} />
            <Route path="/companies" element={<Companies />} />
            <Route path="/discover" element={<DiscoverToCompaniesRedirect />} />
            <Route path="/companies/:slug" element={<CompanyDetails />} />
            <Route path="/categories" element={<Categories />} />
            <Route path="/categories/:slug" element={<CategoryLanding />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/career-guard" element={<CareerGuard />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>

      <Footer />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AppShell />
    </BrowserRouter>
  );
}

export default App;
