import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "GenQA Studio",
  description: "The testing lifecycle, run by a crew of AI agents and approved by a human.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <nav className="nav">
          <Link href="/" className="brand">
            <span className="logo" aria-hidden>
              ✓
            </span>
            GenQA <b>Studio</b>
          </Link>
          <div className="nav-links">
            <Link href="/studio">Studio</Link>
            <Link href="/plan">One-page plan</Link>
            <Link href="/modules/requirements">Modules</Link>
            <a href="https://github.com/enriquedcs/genqa-studio" target="_blank" rel="noreferrer">
              GitHub
            </a>
          </div>
        </nav>
        <main>{children}</main>
        <footer className="footer">
          AI drafts, code verifies, you sign off. · Companion code for the book.
        </footer>
      </body>
    </html>
  );
}
