import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "@phosphor-icons/react/dist/ssr";
import "@fontsource-variable/ibm-plex-sans";
import "@fontsource-variable/jetbrains-mono";
import { NavLinks } from "@/components/NavLinks";
import "./globals.css";

export const metadata: Metadata = {
  title: "GenQA Studio",
  description: "The testing lifecycle, run by a crew of AI agents and approved by a human.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <nav className="nav" aria-label="Main">
          <Link href="/" className="brand">
            <span className="logo" aria-hidden="true">
              <Check size={18} weight="bold" />
            </span>
            <span className="brand-name">
              GenQA <b>Studio</b>
            </span>
          </Link>
          <NavLinks />
        </nav>
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <footer className="footer">
          AI drafts, code verifies, you sign off. · Companion code for the book.
        </footer>
      </body>
    </html>
  );
}
