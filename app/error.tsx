"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="wrap flex min-h-[60svh] flex-col items-center justify-center gap-6 text-center">
      <p className="font-serif text-3xl font-light">Something went wrong.</p>
      <button type="button" className="btn-line" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
