import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Discern: open-source cookieless analytics",
  description: "Privacy-friendly website analytics you can self-host.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header>
          <Link href="/" className="brand">Discern</Link>
          <Link href="/sites">Websites</Link>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
