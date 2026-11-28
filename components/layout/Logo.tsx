import Link from "next/link";

export function Logo({ size = "md", className = "" }: { size?: "sm" | "md"; className?: string }) {
  const box = size === "sm" ? "h-[76px] w-[76px]" : "h-[92px] w-[92px]";
  return (
    <Link
      href="/"
      aria-label="DUDU7 home"
      className={`relative z-10 grid place-content-center rounded-full border border-line bg-cream text-center ${box} ${className}`}
    >
      <span className={`font-serif font-light italic leading-[.9] text-rose ${size === "sm" ? "text-[25px]" : "text-[30px]"}`}>D7</span>
      <span className="mt-1 pl-[.34em] text-[9px] tracking-[.34em] text-ink-mid">DUDU7</span>
    </Link>
  );
}
