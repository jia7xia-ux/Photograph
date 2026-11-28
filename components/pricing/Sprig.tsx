/** Decorative dried-flower sprig (deterministic, so server and client match). */
function build() {
  let s = 77;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const parts: string[] = [
    '<path d="M40 380 C70 300 110 220 170 120 C200 70 230 40 270 10" stroke="#b9977c" stroke-width="2" fill="none"/>',
  ];
  for (let k = 0; k < 26; k++) {
    const t = k / 26;
    const x = 40 + t * 230 + Math.sin(t * 9) * 8;
    const y = 380 - t * 370;
    const side = k % 2 ? 1 : -1;
    const len = 18 + r() * 26;
    const ang = (side * (35 + r() * 30) - 90) * (Math.PI / 180);
    const bx = x + Math.cos(ang) * len;
    const by = y + Math.sin(ang) * len;
    parts.push(`<path d="M${x.toFixed(0)} ${y.toFixed(0)} L${bx.toFixed(0)} ${by.toFixed(0)}" stroke="#c4a58c" stroke-width="1.2"/>`);
    for (let j = 0; j < 4; j++) {
      parts.push(`<circle cx="${(bx + (r() - 0.5) * 16).toFixed(0)}" cy="${(by + (r() - 0.5) * 16).toFixed(0)}" r="${(2 + r() * 3).toFixed(1)}" fill="#d9bfa8"/>`);
    }
  }
  return parts.join("");
}
const SVG = build();

export function Sprig({ className = "" }: { className?: string }) {
  return <svg className={className} viewBox="0 0 300 380" aria-hidden dangerouslySetInnerHTML={{ __html: SVG }} />;
}
