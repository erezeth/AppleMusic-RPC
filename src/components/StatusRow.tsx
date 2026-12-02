interface StatusRowProps {
  label: string;
  value: string;
  tone: "ok" | "warn" | "off";
}

const dot = {
  ok: "bg-emerald-400",
  warn: "bg-amber-400",
  off: "bg-zinc-500",
};

export function StatusRow({ label, value, tone }: StatusRowProps) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot[tone]}`} aria-hidden="true" />
      <span className="text-muted">{label}</span>
      <span className="text-ink/90">{value}</span>
    </div>
  );
}
