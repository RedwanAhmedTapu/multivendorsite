import React from "react";
import Footer from "@/components/footer/Footer";

// Storefront route group: pages that render the shared global footer below
// their content (the homepage gets its footer from LayoutProvider instead, so
// it stays outside this group). The spacer keeps the fixed mobile bottom nav
// from covering the footer's last row on small screens.
export default function StorefrontLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Footer />
      <div className="h-16 md:hidden" aria-hidden="true" />
    </>
  );
}
