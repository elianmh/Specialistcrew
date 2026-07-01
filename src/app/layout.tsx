import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Providers from "./Providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Specialist Crew | Premium Web Development",
  description: "We build premium digital experiences. Specialist Crew focuses on robust engineering, stunning visuals, and absolute transparency.",
  openGraph: {
    title: "Specialist Crew | Premium Web Development",
    description: "We build premium digital experiences. Specialist Crew focuses on robust engineering, stunning visuals, and absolute transparency.",
    url: "https://specialistcrew.com",
    siteName: "Specialist Crew",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Specialist Crew | Premium Web Development",
    description: "We build premium digital experiences.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
