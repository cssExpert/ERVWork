import { PRODUCT_NAME } from "@ervwork/config/brand";

/** Three lanes of work at different heights, like a board. */
export function Mark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="var(--brand)" />
      <g fill="var(--brand-foreground)"><rect x="5" y="5.5" width="3.6" height="13" rx="1.2" /><rect x="10.2" y="5.5" width="3.6" height="8" rx="1.2" /><rect x="15.4" y="5.5" width="3.6" height="10.5" rx="1.2" /></g>
    </svg>
  );
}

export function Wordmark() {
  return <span className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight"><Mark /> {PRODUCT_NAME}</span>;
}
