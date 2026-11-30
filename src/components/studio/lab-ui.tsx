import type { ReactNode } from "react";
import { FlaskConical, ShieldAlert } from "lucide-react";
import type { RunResult } from "@/lib/studio/lab";
import { Badge } from "./shared";

export function DataTable({ columns, rows }: { columns: string[]; rows: ReactNode[][] }) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="detail-grid">
      {items.map(([k, v]) => (
        <div className="detail-field" key={k}>
          <dt>{k}</dt>
          <dd>{v || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
export function ResultView({
  result,
  meta,
  tier = "Experimental",
}: {
  result: RunResult;
  meta?: string;
  tier?: "Experimental" | "Validated";
}) {
  return (
    <div className="grid gap-4" data-testid="experiment-result">
      <div className="flex flex-wrap items-center gap-2">
        {result.supported ? (
          <Badge tone={tier === "Validated" ? "green" : "blue"}>
            <FlaskConical size={11} />
            {tier === "Validated" ? "Validated answer · not released" : "Experimental answer"}
          </Badge>
        ) : (
          <Badge tone="red">
            <ShieldAlert size={11} />
            Limitation · no answer generated
          </Badge>
        )}
        <Badge>Synthetic data</Badge>
        {result.simulated && <Badge tone="violet">Simulated action</Badge>}
        {meta && <span className="text-[11px] text-muted-foreground">{meta}</span>}
      </div>
      <p className="text-sm leading-7">{result.answer}</p>
      {result.figures.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          {result.figures.map((f) => (
            <div key={f.label} className="detail-field">
              <div className="text-[10px] text-muted-foreground">{f.label}</div>
              <div className="mt-1 text-base font-semibold">{f.value}</div>
            </div>
          ))}
        </div>
      )}
      {result.rows.length > 0 && <DataTable columns={result.columns} rows={result.rows} />}
      {result.evidence.length > 0 && (
        <Section title="Source evidence">
          {result.evidence.map((e) => (
            <li key={e} className="font-mono text-[11px]">
              {e}
            </li>
          ))}
        </Section>
      )}
      {result.assumptions.length > 0 && (
        <Section title="Assumptions">
          {result.assumptions.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </Section>
      )}
      <Section title="Limitations">
        {result.limitations.map((e) => (
          <li key={e}>{e}</li>
        ))}
      </Section>
    </div>
  );
}
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-2 text-[11px] font-semibold">{title}</div>
      <ul className="grid list-disc gap-1 pl-5 text-xs leading-6 text-muted-foreground">
        {children}
      </ul>
    </div>
  );
}
export function TierLegend() {
  return (
    <div className="reference-banner">
      <span>
        <strong>Experimental</strong> answers come from synthetic fixtures.{" "}
        <strong>Validated</strong> answers passed business, data and technical review for one
        connector. <strong>Released production capabilities</strong> are published in Aura through a
        later release process, not from this workspace.
      </span>
    </div>
  );
}
export function errorText(e: unknown) {
  return e instanceof Error ? e.message : "The action could not be completed.";
}
