import Link from "next/link";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import { Theme } from "../components/theme";
import "./globals.css";
const display = localFont({
  src: "../node_modules/@fontsource-variable/fraunces/files/fraunces-latin-full-normal.woff2",
  variable: "--display",
  weight: "100 900",
});
const body = localFont({
  src: "../node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2",
  variable: "--body",
  weight: "400 700",
});
const mono = localFont({
  src: "../node_modules/@fontsource-variable/martian-mono/files/martian-mono-latin-wght-normal.woff2",
  variable: "--mono",
  weight: "100 800",
});
export const metadata = {
  metadataBase: new URL(process.env.ARENA_PUBLIC_ORIGIN || "http://localhost:3000"),
  title: "Fallacy Sparring Partner",
  description: "Sharpen your reasoning in a friendly debate with Nib.",
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={[display.variable, body.variable, mono.variable].join(" ")}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              'try{document.documentElement.dataset.theme=localStorage.getItem("ink-theme")||"paper"}catch{}',
          }}
        />
      </head>
      <body>
        <header>
          <Link href="/">✒ Fallacy Sparring Partner</Link>
          <Theme />
        </header>
        <main>{children}</main>
        <footer>
          Fallacy Sparring Partner <span>Nib’s notebook</span>
        </footer>
      </body>
    </html>
  );
}
