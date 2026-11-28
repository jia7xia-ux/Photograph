/** Simple horizontal or vertical bar rows in HTML (no chart library). */
export function HBars({ items, format = (v: number) => String(v), empty = "No data yet." }: { items: { label: string; value: number }[]; format?: (v: number) => string; empty?: string }) {
  const max = Math.max(0, ...items.map((i) => i.value));
  if (!items.length || max === 0) return <p className="text-sm text-ink-muted">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.label} className="grid grid-cols-[minmax(0,7.5em)_minmax(0,1fr)_auto] items-center gap-3 text-sm">
          <span className="truncate capitalize text-ink-mid">{i.label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-sand">
            <span className="block h-full rounded-full bg-rose" style={{ width: `${(i.value / max) * 100}%` }} />
          </span>
          <span className="whitespace-nowrap text-right tabular-nums text-ink">{format(i.value)}</span>
        </li>
      ))}
    </ul>
  );
}

export function MonthBars({ items, format }: { items: { label: string; value: number; count?: number }[]; format: (v: number) => string }) {
  const max = Math.max(0, ...items.map((i) => i.value));
  return (
    <div className="flex h-56 items-end gap-1.5 sm:gap-2.5">
      {items.map((i, k) => (
        <div key={k} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
          <span className="hidden whitespace-nowrap text-[11px] tabular-nums text-ink-mid sm:block">{i.value ? format(i.value) : ""}</span>
          <span
            className={`w-full rounded-t-sm ${k === items.length - 1 ? "bg-rose" : "bg-rose-mid"}`}
            style={{ height: max ? `${Math.max((i.value / max) * 78, i.value ? 2 : 0)}%` : 0 }}
            title={`${i.label}: ${format(i.value)}${i.count !== undefined ? `, ${i.count} shoots` : ""}`}
          />
          <span className={`whitespace-nowrap text-[10px] text-ink-muted sm:text-[11px] ${k % 2 !== (items.length - 1) % 2 ? "invisible sm:visible" : ""}`}>{i.label.split(" ")[0]}</span>
        </div>
      ))}
    </div>
  );
}
