"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

const LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/bookings", label: "Bookings" },
  { href: "/admin/calendar", label: "Calendar" },
  { href: "/admin/photos", label: "Photos" },
  { href: "/admin/pricing", label: "Pricing" },
  { href: "/admin/props", label: "Props" },
  { href: "/admin/settings", label: "Settings" },
];

export function AdminNav({ email }: { email: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const active = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  async function signOut() {
    await createSupabaseBrowserClient().auth.signOut();
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 border-b border-ink/10 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
        <Link href="/admin" className="font-serif text-xl tracking-[0.3em]">DUDU7</Link>
        <nav className="order-last -mx-1 flex basis-full gap-1 overflow-x-auto sm:order-none sm:flex-1 sm:basis-auto" aria-label="Admin">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={active(l.href) ? "page" : undefined}
              className={`whitespace-nowrap rounded-full px-3 py-2 text-sm ${active(l.href) ? "bg-rose-light text-ink" : "text-ink-mid hover:text-ink"}`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm text-ink-muted sm:ml-0">
          <Link href="/" className="hover:text-ink" target="_blank">View site</Link>
          <span className="hidden md:inline">{email}</span>
          <button type="button" onClick={signOut} className="rounded-full border border-ink/15 px-3 py-1.5 text-ink hover:border-rose">Sign out</button>
        </div>
      </div>
    </header>
  );
}
