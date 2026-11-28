import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap flex min-h-[70svh] flex-col items-center justify-center gap-6 text-center">
      <p className="font-serif text-6xl font-light tracking-[0.3em]">DUDU7</p>
      <p className="text-ink-mid">This page does not exist.</p>
      <Link href="/" className="btn-line">
        Home
      </Link>
    </div>
  );
}
