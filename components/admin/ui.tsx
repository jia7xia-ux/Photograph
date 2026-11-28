import type { BookingStatus } from "@/types";
import { STATUS_LABELS } from "@/types";

const STATUS_STYLE: Record<BookingStatus, string> = {
  confirmed: "bg-rose-light text-ink",
  completed: "bg-ink-mid text-cream",
  cancelled: "bg-ink/5 text-ink-muted line-through",
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs ${STATUS_STYLE[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}

export function PageTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <h1 className="font-serif text-4xl font-light">{children}</h1>
      {aside}
    </div>
  );
}
