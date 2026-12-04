import type { Metadata } from "next";
import { Alexandria, Amiri } from "next/font/google";
import { getPublicSiteUrl } from "@/lib/env";
import "./globals.css";

const alexandria = Alexandria({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-ui",
});

const amiri = Amiri({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-article",
});

const themeInitScript = `(function(){try{var k="rawabet-theme";var t=localStorage.getItem(k);var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;if(t==="light"||t==="dark"){r.dataset.theme=t;}else{r.dataset.theme=d?"dark":"light";}r.style.colorScheme=d?"dark":"light";}catch(e){}})();`;

export const metadata: Metadata = {
  metadataBase: getPublicSiteUrl(),
  title: {
    default: "روابط — منصة صحفية عربية",
    template: "%s | روابط",
  },
  description:
    "منصة صحفية عربية هادئة وموثقة حول إدمان الشاشات واقتصاد الانتباه وآثارهما على الروابط الإنسانية.",
  alternates: {
    types: {
      "application/rss+xml": "/rss.xml",
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      suppressHydrationWarning
      className={`${alexandria.variable} ${amiri.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        className={`${alexandria.variable} ${amiri.variable} min-h-dvh flex flex-col bg-surface-canvas text-ink-primary font-sans`}
      >
        {children}
      </body>
    </html>
  );
}
