"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "./Logo";

const LEFT = [
  { href: "/", label: "Home" },
  { href: "/gallery", label: "Gallery" },
];
const RIGHT = [
  { href: "/pricing", label: "Pricing" },
  { href: "/booking", label: "Booking" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  const link = (n: { href: string; label: string }) => (
    <Link
      key={n.href}
      href={n.href}
      aria-current={active(n.href) ? "page" : undefined}
      className={`relative py-3 text-[11px] uppercase tracking-[.28em] text-ink-mid ${
        active(n.href) ? "after:absolute after:bottom-1.5 after:left-0 after:right-[.28em] after:h-px after:bg-rose" : ""
      }`}
    >
      {n.label}
    </Link>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-cream">
      <div className="mx-auto grid h-[58px] max-w-[1040px] grid-cols-[44px_1fr_44px] items-center px-6 sm:h-16 sm:grid-cols-[1fr_auto_1fr] sm:px-[4vw]">
        <button
          type="button"
          className="flex h-11 w-11 flex-col items-center justify-center gap-[6px] sm:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
        >
          <span className="block h-px w-[22px] bg-ink-mid" />
          <span className="block h-px w-[22px] bg-ink-mid" />
        </button>
        <nav aria-label="Main" className="hidden gap-[clamp(16px,3vw,40px)] sm:flex">
          {LEFT.map(link)}
        </nav>
        <div className="flex justify-center">
          <Logo className="mt-[22px] sm:mt-7" size="md" />
        </div>
        <nav aria-label="Main" className="hidden justify-end gap-[clamp(16px,3vw,40px)] sm:flex">
          {RIGHT.map(link)}
        </nav>
        <span className="sm:hidden" />
      </div>
      {open && (
        <nav id="mobile-nav" aria-label="Main" className="flex flex-col items-center gap-1.5 border-t border-line pb-8 pt-12 sm:hidden">
          {[...LEFT, ...RIGHT].map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active(n.href) ? "page" : undefined}
              className="p-1.5 font-serif text-[26px] uppercase tracking-[.16em] text-ink-mid"
            >
              {n.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
