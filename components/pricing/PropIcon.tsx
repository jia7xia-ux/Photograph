/** Line drawing shown on a prop card until a photo is uploaded in /admin/props. */
const ICONS: Record<string, string> = {
  "teddy-bear": '<circle cx="30" cy="16" r="7"/><circle cx="70" cy="16" r="7"/><circle cx="50" cy="32" r="20"/><ellipse cx="50" cy="72" rx="24" ry="22"/>',
  "small-lion": '<circle cx="50" cy="44" r="30" stroke-dasharray="4 4"/><circle cx="50" cy="44" r="18"/><path d="M45 50 Q50 54 55 50"/>',
  balloons: '<ellipse cx="38" cy="32" rx="16" ry="20"/><ellipse cx="62" cy="38" rx="15" ry="19"/><path d="M38 52 Q44 72 50 92 M62 57 Q56 74 50 92"/>',
  bouquet: '<circle cx="38" cy="30" r="10"/><circle cx="58" cy="26" r="11"/><circle cx="50" cy="44" r="10"/><path d="M40 52 L50 92 L60 52"/>',
  sash: '<path d="M28 12 L72 88 M40 12 L84 88 M28 12 L40 12 M72 88 L84 88"/>',
  "graduation-gown": '<path d="M36 14 Q50 22 64 14 L84 40 L72 46 L68 34 L70 92 L30 92 L32 34 L28 46 L16 40Z"/>',
};
const FALLBACK = '<rect x="24" y="24" width="52" height="52" rx="6"/><path d="M24 64 L42 48 L56 60 L64 54 L76 64"/>';

export function PropIcon({ slug }: { slug: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className="w-[46%]"
      fill="none"
      stroke="#b08a6e"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      dangerouslySetInnerHTML={{ __html: ICONS[slug] ?? FALLBACK }}
    />
  );
}
