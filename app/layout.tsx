import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import "./globals.css";

export const metadata: Metadata = {
  title: "Discern: open-source cookieless analytics",
  description: "Privacy-friendly website analytics you can self-host.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="border-b">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <Link href="/" className="font-semibold tracking-tight">Discern</Link>
            <nav aria-label="Main navigation">
              <Link href="/sites" className={buttonVariants({ variant: "ghost" })}>
                Websites
              </Link>
              <Link href="/settings" className={buttonVariants({ variant: "ghost" })}>
                Settings
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">{children}</main>
      </body>
    </html>
  );
}
