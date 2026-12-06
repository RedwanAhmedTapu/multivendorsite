import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Accounting",
};

// Legacy deep links are redirected per page. The parallel `@main` slot is kept
// only to satisfy the generated layout type; it is intentionally not rendered.
export default function AccountingLayout({
  children,
}: {
  children: ReactNode;
  main: ReactNode;
}) {
  return children;
}
