import type { Metadata } from "next";
import Link from "next/link";
import { getShopTimeZone } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  title: "ShelfSmart",
  description: "Simple billing and stock tracker for a single shop",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const timeZone = getShopTimeZone();

  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <div className="container header-inner">
            <Link href="/" className="brand">
              <span className="brand-mark" aria-hidden="true">
                S
              </span>
              <span className="brand-text">
                <span className="brand-name">ShelfSmart</span>
                <span className="brand-sub">Retail Counter</span>
              </span>
            </Link>

            <nav className="nav">
              <Link href="/">Today&apos;s Summary</Link>
              <Link href="/items">Items</Link>
              <Link href="/bills/new">New Bill</Link>
            </nav>

            <span className="tz-chip" title="Configured shop time zone">
              <span className="tz-dot" aria-hidden="true" />
              {timeZone}
            </span>
          </div>
        </header>

        <main className="container main-content">{children}</main>
      </body>
    </html>
  );
}
