import type { ReactNode } from "react";
import { Loader2, ChevronDown } from "lucide-react";

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-10">
      <h1 className="text-[28px] font-semibold tracking-tight text-text">{title}</h1>
      {subtitle && <p className="mt-2 text-[15px] leading-relaxed text-text-secondary">{subtitle}</p>}
    </div>
  );
}

export function FieldLabel({ children, upper }: { children: ReactNode; upper?: boolean }) {
  return (
    <label
      className={
        upper
          ? "mb-2.5 block text-xs font-medium uppercase tracking-wider text-muted"
          : "mb-2.5 block text-sm font-medium text-text-secondary"
      }
    >
      {children}
    </label>
  );
}

export function TextInput(
  props: React.InputHTMLAttributes<HTMLInputElement> & { value: string; onChange: (v: string) => void }
) {
  const { value, onChange, className = "", ...rest } = props;
  return (
    <input
      {...rest}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full rounded-[10px] border border-subtle bg-card-2 px-3.5 py-3 text-[15px] text-text outline-none transition-colors placeholder:text-muted focus:border-accent-border ${className}`}
    />
  );
}

export function Select({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full appearance-none rounded-[10px] border border-subtle bg-card-2 px-3.5 py-3 pr-10 text-[15px] text-text outline-none focus:border-accent-border"
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-muted" />
    </div>
  );
}

const variantClasses: Record<string, string> = {
  primary: "bg-accent text-white",
  secondary: "bg-card-2 text-text border border-subtle",
  ghost: "bg-transparent text-text-secondary",
  danger: "bg-transparent text-danger border border-danger/30",
};

export function Button({
  children,
  onClick,
  variant = "primary",
  disabled,
  full,
  loading,
  icon: Icon,
  size = "md",
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  disabled?: boolean;
  full?: boolean;
  loading?: boolean;
  icon?: React.ComponentType<{ size?: number }>;
  size?: "sm" | "md";
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      className={[
        "inline-flex items-center justify-center gap-2 rounded-[10px] font-medium transition-all",
        size === "sm" ? "px-3.5 py-2 text-[13px]" : "px-5 py-3 text-[15px]",
        full ? "w-full" : "",
        disabled || loading ? "cursor-not-allowed opacity-50" : "cursor-pointer",
        variantClasses[variant],
      ].join(" ")}
    >
      {loading ? <Loader2 size={16} className="animate-spin-slow" /> : Icon ? <Icon size={16} /> : null}
      {children}
    </button>
  );
}

export function Card({
  children,
  className = "",
  onClick,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={`rounded-[14px] border border-subtle bg-card p-6 ${onClick ? "cursor-pointer" : ""} ${className}`}
    >
      {children}
    </div>
  );
}

const statusMap: Record<string, { label: string; color: string; bg: string }> = {
  created: { label: "Created", color: "text-muted", bg: "bg-white/6" },
  training: { label: "Training", color: "text-warning", bg: "bg-warning-dim" },
  ready: { label: "Ready", color: "text-success", bg: "bg-success-dim" },
  failed: { label: "Failed", color: "text-danger", bg: "bg-danger-dim" },
  queued: { label: "Queued", color: "text-muted", bg: "bg-white/6" },
  completed: { label: "Completed", color: "text-success", bg: "bg-success-dim" },
  cancelled: { label: "Cancelled", color: "text-muted", bg: "bg-white/6" },
};

export function StatusPill({ status }: { status: string }) {
  const s = statusMap[status] ?? statusMap.created;
  return (
    <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${s.color} ${s.bg}`}>
      {s.label}
    </span>
  );
}

export function EmptyState({
  text,
  sub,
  cta,
  onCta,
}: {
  text: string;
  sub?: string;
  cta?: string;
  onCta?: () => void;
}) {
  return (
    <div className="px-5 py-16 text-center">
      <div className="mb-1.5 text-base text-text">{text}</div>
      {sub && <div className="mb-6 text-sm text-muted">{sub}</div>}
      {cta && onCta && <Button onClick={onCta}>{cta}</Button>}
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="mb-6 rounded-[10px] border border-danger/30 bg-danger-dim px-4 py-3 text-sm text-danger">
      {message}
    </div>
  );
}
