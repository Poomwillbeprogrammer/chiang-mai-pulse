import type { Metadata, Viewport } from "next";
import { Anuphan, JetBrains_Mono } from "next/font/google";
import { FloatingLineCta } from "@/components/FloatingLineCta";
import { TopNav } from "@/components/TopNav";
import { LanguageProvider } from "@/lib/i18n";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const anuphan = Anuphan({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Painaidee_CNX — Smart City Discovery & Footfall",
  description:
    "Hyper-local Smart City discovery & footfall platform for Chiang Mai via LINE OA + Live PM2.5 + PDPA Zero-GPS",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={`${anuphan.variable} ${jetbrainsMono.variable}`}>
      <body>
        <LanguageProvider>
          <TopNav />
          <main className="container">{children}</main>
          <FloatingLineCta />
        </LanguageProvider>
      </body>
    </html>
  );
}
