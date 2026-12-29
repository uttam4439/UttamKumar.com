import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Fallback boundary preventing unhandled runtime/chunk errors from leaving users
 * on a blank page or stuck pre-hydration shell.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Opportunity Finder render boundary caught an error:', error, info.componentStack);
  }

  private handleReload = (): void => {
    try {
      window.fetch(window.location.href, { cache: 'reload' })
        .catch(() => undefined)
        .finally(() => {
          window.location.reload();
        });
    } catch {
      window.location.reload();
    }
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#E5E8CE] text-[#292D29] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-md border border-[#C9D0B6] bg-[#F7F7EF] p-6 sm:p-8 shadow-xs text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-sm bg-[#344B38] font-mono text-xs font-bold text-[#F7F7EF]">
            OF
          </div>
          <h1 className="mt-4 font-display text-xl font-bold text-[#344B38]">
            We hit a temporary loading issue
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#585E53]">
            A newer version of Opportunity Finder may have just deployed or a page resource failed to load.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={this.handleReload}
              className="btn-sage-primary w-full sm:w-auto inline-flex min-h-[42px] items-center justify-center rounded-sm px-5 py-2 font-mono text-xs font-bold"
            >
              Reload Page
            </button>
            <a
              href="/"
              className="w-full sm:w-auto inline-flex min-h-[42px] items-center justify-center rounded-sm border border-[#A9B99B] bg-[#EEF1DF] px-5 py-2 font-mono text-xs font-bold text-[#344B38] hover:border-[#344B38]"
            >
              Back to Home
            </a>
          </div>
        </div>
      </div>
    );
  }
}
