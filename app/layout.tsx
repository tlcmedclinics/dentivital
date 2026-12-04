import type { Metadata } from "next";
import { Bodoni_Moda, Manrope } from "next/font/google";
import "./globals.css";
import Providers from "@/components/layout/Providers";
import SiteChrome from "@/components/layout/SiteChrome";
import { getSession } from "@/lib/auth";

// Display: Bodoni Moda, a high-contrast serif with an optical-size axis, so
// big headlines stay crisp and elegant. Body/UI: Manrope, clean and very
// readable at small sizes.
const bodoni = Bodoni_Moda({
  variable: "--font-bodoni",
  subsets: ["latin"],
  axes: ["opsz"],
  style: ["normal", "italic"],
  display: "swap",
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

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
        className={`${bodoni.variable} ${manrope.variable} antialiased`}
      >
        <Providers initialUser={session}>
          <SiteChrome>{children}</SiteChrome>
        </Providers>
      </body>
    </html>
  );
}
