import type { Metadata } from "next";
import { Archivo, IBM_Plex_Mono, Inter } from "next/font/google";
import Footer from "@/components/Footer";
import { TOTAL_PAPERS, formatCount, journalsLabel, yearRange } from "@/constants/coverage";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// Variable font with a width axis, so headings can use the condensed cut.
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: {
    default: "Chemical Funding Atlas",
    template: "%s | Chemical Funding Atlas",
  },
  description:
    `Who funds the science on the chemicals around us? Trace the funders, universities and researchers behind ${formatCount(TOTAL_PAPERS)} papers from ${journalsLabel()}, ${yearRange()}.`,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${archivo.variable} ${plexMono.variable}`}>
      <body
        className={`antialiased bg-paper text-ink min-h-screen flex flex-col`}
      >
        <div className="flex-1">{children}</div>
        <Footer />
      </body>
    </html>
  );
}
