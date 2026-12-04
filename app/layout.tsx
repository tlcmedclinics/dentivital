import type { Metadata } from "next";
// Fonts are bundled from npm (self-hosted), so the build never has to reach
// Google Fonts. Bodoni Moda for headings, Manrope for everything else.
import "@fontsource-variable/bodoni-moda/opsz.css";
import "@fontsource-variable/bodoni-moda/opsz-italic.css";
import "@fontsource-variable/manrope";
import "./globals.css";
import Providers from "@/components/layout/Providers";
import SiteChrome from "@/components/layout/SiteChrome";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "Dentivital | Triple Action, Zero Sensitivity Whitening",
    template: "%s | Dentivital",
  },
  description:
    "Teeth whitening made easy and safe with Dentivital. Enamel restoration, improved gum health, and zero-sensitivity whitening in one easy application.",
  openGraph: {
    title: "Dentivital | Triple Action, Zero Sensitivity Whitening",
    description:
      "Whiter teeth, repaired enamel and healthier gums in one 30-minute application. All-natural, clinically backed formulas.",
    type: "website",
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();

  return (
    <html lang="en" data-scroll-behavior="smooth">
      {/* Browser extensions such as Grammarly inject attributes onto <body>
          before React hydrates, which React reports as a mismatch. */}
      <body
        suppressHydrationWarning
        className="antialiased"
      >
        <Providers initialUser={session}>
          <SiteChrome>{children}</SiteChrome>
        </Providers>
      </body>
    </html>
  );
}
