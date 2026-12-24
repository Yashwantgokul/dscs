import type { Metadata, Viewport } from "next";
import { Hubot_Sans, Mona_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { Cursor } from "@/components/Cursor";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { InlineScript } from "@/components/InlineScript";
import { Partners } from "@/components/Partners";
import { SmoothScroll } from "@/components/SmoothScroll";
import { StageCanvas } from "@/components/StageCanvas";
import "./globals.css";

const hubot = Hubot_Sans({ subsets: ["latin"], axes: ["wdth"], variable: "--font-hubot" });
const mona = Mona_Sans({ subsets: ["latin"], variable: "--font-mona" });

export const metadata: Metadata = {
  title: { default: "DSCS, VIT Chennai", template: "%s | DSCS, VIT Chennai" },
  description:
    "The Department Society of Cyber Security at VIT Chennai: a community of thinkers, builders and defenders shaping a more secure digital world.",
};
export const viewport: Viewport = { themeColor: "#ffffff" };

// Runs before first paint so returning visitors never see the intro flash.
const introCheck = `try{if(localStorage.getItem("dscs-opening-seen")||matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("intro-skip")}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${hubot.variable} ${mona.variable}`} suppressHydrationWarning>
      <head>
        <InlineScript html={introCheck} />
      </head>
      <body>
        <a href="#main" className="sr-only z-[70] bg-white p-3 text-black focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
          Skip to content
        </a>
        <Header />
        <StageCanvas />
        <main id="main">{children}</main>
        <Partners />
        <Footer />
        <SmoothScroll />
        <Cursor />
      </body>
    </html>
  );
}
