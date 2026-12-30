import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { EmptyState } from '../components/ui/FeedbackStates';
import { PageContainer } from '../components/ui/PageContainer';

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
    <PageContainer className="py-16 sm:py-24 text-[#30372F]">
      <div className="mx-auto max-w-xl">
        <EmptyState
          icon={Compass}
          title="Page Not Found"
          description="The route, company, or category you requested does not exist or has been relocated within our directory."
          actions={
            <>
              <Link
                to="/"
                className="btn-sage-secondary inline-flex min-h-[44px] items-center justify-center gap-1.5 px-5 py-2.5 text-sm"
              >
                <ArrowLeft className="h-4 w-4 shrink-0 text-[#567254]" aria-hidden="true" />
                <span>Return Home</span>
              </Link>
              <Link
                to="/companies"
                className="btn-sage-primary inline-flex min-h-[44px] items-center justify-center px-5 py-2.5 text-sm"
              >
                Browse Companies
              </Link>
            </>
          }
        />
      </div>
    </PageContainer>
  );
}
export default NotFound;
