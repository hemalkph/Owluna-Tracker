import { APP_NAME, mobileColors } from "@owluna/shared";
import type { Metadata } from "next";
import { Nunito_Sans } from "next/font/google";

import { Providers } from "@/components/providers";

import "./globals.css";

const nunitoSans = Nunito_Sans({
  variable: "--font-nunito-sans",
  subsets: ["latin"],
});

const cssVars = (p: Record<string, string>) =>
  Object.entries(p)
    .map(([name, value]) => `--ow-${name}:${value};`)
    .join("");
const themeCss = `:root{${cssVars(mobileColors.light)}}@media (prefers-color-scheme: dark){:root{${cssVars(mobileColors.dark)}}}`;

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Loved in every phase.",
  // Private dashboard: keep it out of search engines (robots.ts says the same to crawlers).
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${nunitoSans.variable} h-full antialiased`}>
      <head>
        {/* Our own constant token values, not user input. */}
        <style dangerouslySetInnerHTML={{ __html: themeCss }} />
      </head>
      <body className="flex min-h-full flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
