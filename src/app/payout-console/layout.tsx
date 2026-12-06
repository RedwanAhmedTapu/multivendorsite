import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./payout-console.css";

// Fidelity console: a 1:1 rebuild of the Stitch "FinixMart Admin Console"
// payout screens. Styles are scoped to .payout-console (see payout-console.css);
// Material Symbols Outlined is the same icon font the Stitch pages load.
export const metadata: Metadata = {
  title: "Vendor Payouts | FinixMart Admin",
};

export default function PayoutConsoleLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200"
      />
      {children}
    </>
  );
}
