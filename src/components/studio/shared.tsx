import type { ReactNode } from "react";
import { Search, ChevronRight, Home, Inbox, Clock3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
export function Badge({ children, tone = "" }: { children: ReactNode; tone?: string }) {
  const v = String(children);
  const t =
    tone ||
    (["Accepted", "Validated", "Completed", "Available"].includes(v)
      ? "green"
      : ["Changes Requested", "Being Refined", "Ready for Your Review", "Running"].includes(v)
        ? "amber"
        : ["Rejected", "Failed", "Unavailable", "Not Currently Planned"].includes(v)
          ? "red"
          : ["Experimental", "Being Explored", "Simulated"].includes(v)
            ? "blue"
            : "") ||
    (["Active", "Published", "Approved", "Mapped"].includes(String(children))
      ? "green"
      : ["Under Exploration", "New", "Linked to Demand"].includes(String(children))
        ? "blue"
        : ["High", "Under Review", "Shortlisted"].includes(String(children))
          ? "amber"
          : String(children) === "Unmapped"
            ? "violet"
            : "");
  return <span className={`badge ${t}`}>{children}</span>;
}
export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <>
      <div className="breadcrumb">
        <Home size={12} />
        <ChevronRight size={11} />
        <span>Demand Studio</span>
        <ChevronRight size={11} />
        <span className="text-foreground">{title}</span>
      </div>
      <div className="page-header">
        <div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        <div className="actions">{children}</div>
      </div>
    </>
  );
}
export function Panel({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export function SearchBox({
  value,
  onChange,
  placeholder = "Search…",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="search-box">
      <Search size={15} />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
export function Select({
  value,
  onChange,
  options,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  label: string;
}) {
  return (
    <select
      aria-label={label}
      className="studio-input"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}
export function Field({
  label,
  children,
  full = false,
}: {
  label: string;
  children: ReactNode;
  full?: boolean;
}) {
  return (
    <label className={`field ${full ? "span-full" : ""}`}>
      {label}
      {children}
    </label>
  );
}
export function Modal({
  title,
  description = "Synthetic reference workspace · Internal use only",
  open,
  onClose,
  children,
}: {
  title: string;
  description?: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      <DialogContent className="modal-scroll max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
export function Empty({
  title = "No records found",
  description = "No records match the selected filters.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="empty-state">
      <Inbox size={30} strokeWidth={1.5} />
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  );
}
export function Tabs({
  tabs,
  value,
  onChange,
}: {
  tabs: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="tabbar" role="tablist">
      {tabs.map((t) => (
        <Button
          key={t}
          variant="ghost"
          role="tab"
          aria-selected={t === value}
          className={`tab-button ${t === value ? "selected" : ""}`}
          onClick={() => onChange(t)}
        >
          {t}
        </Button>
      ))}
    </div>
  );
}
export function History({ items }: { items: string[] }) {
  return (
    <div>
      {items.map((h, i) => (
        <div key={`${h}-${i}`} className="history-item">
          <Clock3 size={14} className="text-muted-foreground" />
          {h}
        </div>
      ))}
    </div>
  );
}
export function Footer() {
  return (
    <footer className="page-footer">
      <span>
        Aurumi Demand Studio <span className="mx-2">/</span> Functional engineering reference
      </span>
      <span>
        Phase 2 <span className="mx-2">·</span> Synthetic data only <span className="mx-2">·</span>{" "}
        v1.0
      </span>
    </footer>
  );
}
export function routeHead(title: string, description: string) {
  return {
    meta: [
      { title: `${title} | Aurumi Demand Studio` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} | Aurumi Demand Studio` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
