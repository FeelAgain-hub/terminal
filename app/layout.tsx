import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Fraunces, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "cyrillic-ext"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700", "800"],
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-serif",
  weight: ["400", "500", "600", "700"],
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin", "cyrillic"],
  variable: "--font-mono",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "FEEL Again — Executive Banking Briefing & MHPSS Infrastructure",
  description:
    "Decision-grade banking briefing integrating dashboard.feelagain.me telemetry, hover-to-reveal financial projections, and Google Workspace tools.",
  openGraph: {
    title: "FEEL Again — Executive Banking Briefing & MHPSS Infrastructure",
    description:
      "Decision-grade banking briefing integrating dashboard.feelagain.me telemetry, hover-to-reveal financial projections, and Google Workspace tools.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${fraunces.variable} ${ibmPlexMono.variable}`}
      suppressHydrationWarning
    >
      <body className="antialiased font-sans bg-[#0F2B46] text-slate-200" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
