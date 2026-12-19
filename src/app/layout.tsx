import type { Metadata } from "next";
import { AuthProvider } from "@/components/AuthProvider";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "KoloDraw — Pay ₦500/month, get entered into every raffle automatically",
    template: "%s | KoloDraw",
  },
  description:
    "Join KoloPass for ₦500/month to get 1 free ticket in every live raffle draw across Nigeria, plus buy extra tickets from ₦50 to boost your odds.",
  openGraph: {
    title: "KoloDraw — Win phones, gadgets & gifts from ₦50 a ticket",
    description:
      "Pick a prize, grab a ticket from ₦50, and watch the countdown. Every closed draw picks one lucky winner at random.",
    type: "website",
    locale: "en_NG",
    siteName: "KoloDraw",
  },
};

const COLOR_SCHEME_INIT_SCRIPT =
  'try{const s=localStorage.getItem("color-scheme");if(s==="light"||s==="dark")document.querySelector(\'meta[name="color-scheme"]\').content=s;}catch{}';

const WEBSITE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "KoloDraw",
  description:
    "Nigerian peer-to-peer raffle draw marketplace where anyone can enter to win real items from ₦50 or host their own draw.",
  inLanguage: "en-NG",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
        <script
          dangerouslySetInnerHTML={{ __html: COLOR_SCHEME_INIT_SCRIPT }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(WEBSITE_JSON_LD) }}
        />
      </head>
      <body className="flex min-h-dvh flex-col bg-canvas text-text-primary">
        <AuthProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}
