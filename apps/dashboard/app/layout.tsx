import { APP_NAME, colors, type Palette } from "@owluna/shared";
import type { Metadata } from "next";
import { Lora, Nunito_Sans } from "next/font/google";
import "./globals.css";

const lora = Lora({ variable: "--font-lora", subsets: ["latin"] });
const nunitoSans = Nunito_Sans({
  variable: "--font-nunito-sans",
  subsets: ["latin"],
});

const cssVars = (p: Palette) =>
  Object.entries(p)
    .map(([name, value]) => `--ow-${name}:${value};`)
    .join("");
const themeCss = `:root{${cssVars(colors.light)}}@media (prefers-color-scheme: dark){:root{${cssVars(colors.dark)}}}`;

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Loved in every phase.",
  // Private dashboard: keep it out of search engines (robots.ts says the same to crawlers).
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${lora.variable} ${nunitoSans.variable} h-full antialiased`}
    >
      <head>
        {/* Our own constant token values, not user input. */}
        <style dangerouslySetInnerHTML={{ __html: themeCss }} />
      </head>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
