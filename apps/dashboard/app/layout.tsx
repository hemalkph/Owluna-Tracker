import { APP_NAME, colors, type Palette } from "@owluna/shared";
import type { Metadata } from "next";
import { Lora, Nunito_Sans } from "next/font/google";
import "./globals.css";

const lora = Lora({ variable: "--font-lora", subsets: ["latin"] });
const nunitoSans = Nunito_Sans({ variable: "--font-nunito-sans", subsets: ["latin"] });

const cssVars = (p: Palette) =>
  Object.entries(p)
    .map(([name, value]) => `--${name}:${value};`)
    .join("");
const themeCss = `:root{${cssVars(colors.light)}}@media (prefers-color-scheme: dark){:root{${cssVars(colors.dark)}}}`;

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Loved in every phase.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${lora.variable} ${nunitoSans.variable} h-full antialiased`}>
      <head>
        {/* Our own constant token values, not user input. */}
        <style dangerouslySetInnerHTML={{ __html: themeCss }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
