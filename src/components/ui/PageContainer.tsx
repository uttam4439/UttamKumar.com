import type { ReactNode } from 'react';

interface PageContainerProps {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'main';
}

/**
 * Single responsive grid container aligned across every Opportunity Finder route
 * and layout chrome (16px -> 20px -> 28px -> 40px horizontal gutters, max 1320px).
 */
export function PageContainer({
  children,
  className = '',
  as: Component = 'div',
}: PageContainerProps) {
  return (
    <Component className={`of-container ${className}`}>
      {children}
    </Component>
  );
}
