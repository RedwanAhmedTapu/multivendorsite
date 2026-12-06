// components/Container.tsx
import { ReactNode } from 'react';
import type { ContainerWidth } from '@/lib/storefront-theme/model';

/**
 * Width presets for published storefront themes (Phase 4). Literal classes
 * only — the admin picks a preset, never a raw size. Gutters scale with the
 * breakpoint so no preset can cause horizontal scroll at 390 / 768 / 1440.
 */
const WIDTH_CLASS: Record<ContainerWidth, string> = {
  full: 'w-full max-w-none',
  wide: 'mx-auto w-full max-w-7xl',
  standard: 'mx-auto w-full max-w-4xl lg:max-w-[85%]',
  narrow: 'mx-auto w-full max-w-3xl',
};

interface ContainerProps {
  children: ReactNode;
  className?: string;
  /** Drop the default `md:my-4` vertical margin (used inside the fixed header). */
  bare?: boolean;
  /**
   * Published-theme container width. When set, the legacy `md:my-4` margin and
   * `sm:p-0` are replaced by responsive gutters, so every section shares one
   * edge. When omitted the legacy markup is byte-identical.
   */
  width?: ContainerWidth;
}

export const Container = ({ children, className = "", bare = false, width }: ContainerProps) => {
  if (width) {
    return (
      <div className={`${WIDTH_CLASS[width]} px-3 sm:px-4 md:px-6 lg:px-8 ${className}`}>
        {children}
      </div>
    );
  }
  return (
    <div className={`max-w-4xl   lg:max-w-[85%]  mx-auto px-3 sm:px-0 ${bare ? "" : "md:my-4"} ${className}`}>
      {children}
    </div>
  );
};
