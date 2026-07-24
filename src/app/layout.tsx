import type { Metadata } from "next";
import {
  Fraunces,
  IBM_Plex_Sans,
  IBM_Plex_Mono,
  Caveat,
  Kalam,
  Patrick_Hand,
} from "next/font/google";
import NextTopLoader from "nextjs-toploader";
import { Analytics } from "@vercel/analytics/next";
import { ThemeProvider } from "@/components/ThemeProvider";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  weight: ["500", "600", "700"],
});

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  variable: "--font-plex-sans",
  weight: ["400", "500", "600"],
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-plex-mono",
  weight: ["400", "500"],
});

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-hand-caveat",
  weight: ["500", "600"],
});

const kalam = Kalam({
  subsets: ["latin"],
  variable: "--font-hand-kalam",
  weight: ["400", "700"],
});

const patrickHand = Patrick_Hand({
  subsets: ["latin"],
  variable: "--font-hand-patrick",
  weight: ["400"],
});

export const metadata: Metadata = {
  title: "Rx Interact",
  description: "Drug interaction and dosage reference for pharmacy students.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${fraunces.variable} ${plexSans.variable} ${plexMono.variable} ${caveat.variable} ${kalam.variable} ${patrickHand.variable}`}
    >
      <body className="bg-paper font-sans text-ink antialiased">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <NextTopLoader
            color="#0F6E5C"
            height={2}
            showSpinner={false}
            shadow={false}
          />
          {children}
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
