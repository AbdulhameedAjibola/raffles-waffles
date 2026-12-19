"use client";

import { useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";

interface CountdownTimerProps {
  endsAt: string;
  compact?: boolean;
  onExpire?: () => void;
}

interface TimeParts {
  remainingMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function computeRemaining(endsAt: string): TimeParts {
  const target = new Date(endsAt).getTime();
  const remainingMs = Math.max(0, target - Date.now());
  const totalSeconds = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { remainingMs, days, hours, minutes, seconds };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function CountdownTimer({
  endsAt,
  compact = false,
  onExpire,
}: CountdownTimerProps) {
  const [time, setTime] = useState<TimeParts | null>(null);
  const expiredFiredRef = useRef(false);

  useEffect(() => {
    expiredFiredRef.current = false;

    const tick = () => {
      const next = computeRemaining(endsAt);
      setTime(next);
      if (next.remainingMs === 0 && !expiredFiredRef.current) {
        expiredFiredRef.current = true;
        onExpire?.();
      }
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [endsAt, onExpire]);

  if (!time) {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-text-muted">
        <Clock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        <span>--:--:--</span>
      </span>
    );
  }

  if (time.remainingMs === 0) {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium tabular-nums text-text-muted">
        <Clock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        <span>Ended</span>
      </span>
    );
  }

  const isUrgent = time.remainingMs < 24 * 60 * 60 * 1000;

  if (compact) {
    const label =
      time.days > 0
        ? `${time.days}d ${time.hours}h ${pad2(time.minutes)}m`
        : `${pad2(time.hours)}h ${pad2(time.minutes)}m ${pad2(time.seconds)}s`;

    return (
      <span
        className={`inline-flex items-center gap-1 font-mono text-xs font-medium tabular-nums ${
          isUrgent ? "text-accent-warm" : "text-text-secondary"
        }`}
        aria-label={`Time remaining: ${label}`}
      >
        <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-[10px] border px-3 py-2 font-mono text-sm font-semibold tabular-nums ${
        isUrgent
          ? "border-accent-warm/30 bg-accent-warm-soft text-accent-warm"
          : "border-border-subtle bg-surface-subtle text-text-primary"
      }`}
      aria-live="off"
    >
      <Clock className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>
        {time.days > 0 ? `${pad2(time.days)}d : ` : ""}
        {pad2(time.hours)}h : {pad2(time.minutes)}m : {pad2(time.seconds)}s
      </span>
    </div>
  );
}
