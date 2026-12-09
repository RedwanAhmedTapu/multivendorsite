import type { Metadata } from "next";
import { Hanken_Grotesk, Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

import Navbar from "@/components/publicnavbar/Navbar";
import { ActiveLayoutProvider } from "@/components/publicnavbar/ActiveLayoutContext";
import ReduxProvider from "@/context/ReduxProvider";
import MobileBottomNav from "@/components/movilebottomnav/MobileBottomNav";
import SessionReplayBoot from "@/components/analytics/SessionReplayBoot";
import { ProductCardConfigProvider } from "@/components/product/card/ProductCardConfigProvider";
import { getActiveLayoutType, getPublishedProductCardConfig } from "@/lib/theme-utils";
import { getPublishedStorefrontTheme } from "@/lib/storefront-theme/active";
import { buildGlobalPaletteCss, getActivePaletteServer } from "@/lib/palette/active";
import GlobalSpacingStyle from "@/components/layout/GlobalSpacingStyle";

import { config } from "@fortawesome/fontawesome-svg-core";
import "@fortawesome/fontawesome-svg-core/styles.css";

import { Toaster } from "sonner";

config.autoAddCss = false;

// Primary font
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
  weight: ["300", "400", "500", "600", "700"],
});

// Heading font
const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-plus-jakarta",
  weight: ["300", "400", "500", "600", "700"],
});

// Payout console (Stitch finixmart_admin_console). Declared here but only
// applied inside .payout-scope, so the rest of the storefront is untouched.
const hankenGrotesk = Hanken_Grotesk({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-hanken",
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jetbrains",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://finixmart.com.bd"),

  title: {
    default: "FinixMart: One-Stop Shop for All Your Needs",
    template: "%s | FinixMart",
  },

  description:
    "Bangladesh's trusted multi-vendor ecommerce marketplace.",

  applicationName: "FinixMart",

  icons: {
    icon: [
      {
        url: "/finixmart-favicon-16x16.png",
        sizes: "16x16",
        type: "image/png",
      },
      {
        url: "/finixmart-favicon-32x32.png",
        sizes: "32x32",
        type: "image/png",
      },
      {
        url: "/finixmart-favicon-48x48.png",
        sizes: "48x48",
        type: "image/png",
      },
    ],

    shortcut: "/finixmart-favicon-32x32.png",

    apple: "/finixmart-favicon-48x48.png",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Global product card design for every listing below (never throws; defaults on any problem).
  // Published storefront header config: null keeps today's header (never throws).
  // Active global color palette: one palette for the whole application (never
  // throws; the FinixMart default palette on any problem).
  const [productCardConfig, storefrontTheme, activeLayoutType, activePalette] = await Promise.all([
    getPublishedProductCardConfig(),
    getPublishedStorefrontTheme(),
    getActiveLayoutType(),
    getActivePaletteServer(),
  ]);

  // One <style> at the application root: storefront, dashboards and shared
  // components all inherit it, and client-side navigation can never reset it.
  // Empty for the default palette (globals.css :root already carries those
  // exact values), so the default look stays byte-identical.
  const paletteCss = buildGlobalPaletteCss(activePalette);

  return (
    <html
      lang="en"
      className={`${inter.variable} ${plusJakartaSans.variable} ${hankenGrotesk.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        {/* Global palette — SSR'd, so there is no flash of the default colors. */}
        {paletteCss ? (
          <style id="fm-global-palette" data-palette={activePalette.name} dangerouslySetInnerHTML={{ __html: paletteCss }} />
        ) : null}
        {/* Global spacing grid (layout.grid) — homepage LayoutProvider emits
            the layout-resolved overrides deeper in the tree, which win. */}
        <GlobalSpacingStyle theme={storefrontTheme} />
        {/* FontAwesome CDN as backup */}
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css"
        />
      </head>

      <body className="font-sans antialiased">
        <ReduxProvider>
          <ActiveLayoutProvider layoutType={activeLayoutType}>
            <Navbar storefrontTheme={storefrontTheme} />
          </ActiveLayoutProvider>

          <ProductCardConfigProvider config={productCardConfig}>{children}</ProductCardConfigProvider>

          <Toaster
            position="top-right"
            toastOptions={{
              classNames: {
                toast: "group toast",
                title: "text-sm font-semibold",
                description: "text-sm opacity-90",

                actionButton:
                  "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",

                cancelButton:
                  "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",

                success:
                  "bg-green-50 border-green-200 text-green-900",

                error:
                  "bg-red-50 border-red-200 text-red-900",

                warning:
                  "bg-yellow-50 border-yellow-200 text-yellow-900",

                info:
                  "bg-blue-50 border-blue-200 text-blue-900",
              },
            }}
          />

          <MobileBottomNav />
          {/* visual session replay — off unless explicitly enabled for synthetic testing */}
          <SessionReplayBoot />
        </ReduxProvider>
      </body>
    </html>
  );
}