const NAIRA_FORMATTER = new Intl.NumberFormat("en-NG", {
  maximumFractionDigits: 0,
});

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat("en-NG", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Lagos",
});

export function formatNaira(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safe < 0 ? "-" : "";
  return `${sign}₦${NAIRA_FORMATTER.format(Math.abs(safe))}`;
}

export function formatCompactNaira(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  if (safe >= 1_000_000) {
    const millions = safe / 1_000_000;
    const formatted = Number.isInteger(millions)
      ? millions.toFixed(0)
      : millions.toFixed(2).replace(/0$/, "");
    return `₦${formatted}M`;
  }
  return formatNaira(safe);
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${SHORT_DATE_FORMATTER.format(date)} WAT`;
}

export function formatOdds(userTickets: number, totalTickets: number): string {
  if (userTickets <= 0 || totalTickets <= 0) {
    return "0%";
  }
  const pct = (userTickets / totalTickets) * 100;
  if (pct >= 10) return `${pct.toFixed(1)}%`;
  if (pct >= 0.1) return `${pct.toFixed(2)}%`;
  return "<0.1%";
}
