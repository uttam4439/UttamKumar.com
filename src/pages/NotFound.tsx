import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Compass } from 'lucide-react';

export function NotFound() {
  useEffect(() => {
    document.title = '404 Page Not Found — Opportunity Finder';
    const robotsTag = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (robotsTag) {
      robotsTag.setAttribute('content', 'noindex, follow');
    }
    return () => {
      const tag = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
      if (tag) {
        tag.setAttribute('content', 'index, follow');
      }
    };
  }, []);

  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center sm:px-6 text-[#292D29]">
      <div className="inline-flex h-14 w-14 items-center justify-center rounded-sm border border-[#A9B99B] bg-[#F7F7EF] text-[#567254] shadow-xs">
        <Compass className="h-7 w-7" aria-hidden="true" />
      </div>
      <p className="mt-5 font-mono text-xs font-semibold text-[#567254]">
        404 Error • Page Not Found
      </p>
      <h1 className="mt-2 font-display text-3xl font-bold text-[#344B38] sm:text-4xl">
        Page Not Found
      </h1>
      <p className="mt-3 text-xs sm:text-sm text-[#585E53] leading-relaxed max-w-md mx-auto">
        The route, company, or category you requested does not exist or has been relocated within our directory.
      </p>
      <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3">
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-[#A9B99B] bg-[#F7F7EF] px-5 py-2.5 font-mono text-xs font-bold text-[#344B38] transition-colors hover:border-[#344B38] hover:bg-[#EEF1DF]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Return Home</span>
        </Link>
        <Link
          to="/companies"
          className="btn-sage-primary inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm px-5 py-2.5 font-mono text-xs font-bold"
        >
          <span>Browse Companies</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
export default NotFound;
