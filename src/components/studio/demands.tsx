import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Layers3, Link2, ArrowLeft, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useStudio } from "@/lib/studio/store";
import { classifications, demandStatuses, people, stamp, type Demand } from "@/lib/studio/model";
import { Badge, Empty, Field, History, Modal, PageHeader, SearchBox, Select, Tabs } from "./shared";
import { GoldenCaseAction } from "./golden-cases";
import { activeContexts } from "@/lib/studio/graduation";
export function DemandsPage({ initialId = "" }: { initialId?: string }) {
  const { domain, setDomain, ai, lab, phase3 } = useStudio();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All statuses");
  const [detailId, setDetailId] = useState(initialId);
  const [tab, setTab] = useState("Overview");
  const [error, setError] = useState("");
  const rows = domain.demands.filter(
    (d) =>
      `${d.title} ${d.id}`.toLowerCase().includes(query.toLowerCase()) &&
      (status === "All statuses" || d.status === status) &&
      (!lab.experiments.some((e) => e.demandId === d.id) ||
        activeContexts(domain, lab, phase3).some((c) => c.demandId === d.id)),
  );
  const detail = domain.demands.find((d) => d.id === detailId);
  function update(d: Demand, changes: Partial<Demand>) {
    setDomain({
      ...domain,
      demands: domain.demands.map((row) =>
        row.id === d.id
          ? {
              ...row,
              ...changes,
              updated: stamp(),
              history: [
                ...row.history,
                `${stamp().slice(0, 16)} · ${Object.keys(changes).join(", ")} updated.`,
              ],
            }
          : row,
      ),
    });
  }
  function entities() {
    try {
      return [
        ...ai.search("Topics"),
        ...ai.search("Intents"),
        ...ai.search("Business Skills"),
        ...ai.search("Utterances"),
      ];
    } catch {
      return [];
    }
  }
  return (
    <>
      <PageHeader
        title="Consolidated Demands"
        description="Distinct business requirements backed by original submission evidence."
      >
        <Button variant="outline" asChild>
          <Link to="/inbox">
            <ArrowLeft />
            Demand inbox
          </Link>
        </Button>
      </PageHeader>
      <section className="panel">
        <div className="filterbar">
          <SearchBox value={query} onChange={setQuery} placeholder="Search demands…" />
          <Select
            label="Demand status filter"
            value={status}
            onChange={setStatus}
            options={["All statuses", ...demandStatuses]}
          />
          <span className="ml-auto text-xs text-muted-foreground">{rows.length} demands</span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Business requirement</th>
                <th>Classification</th>
                <th>Status</th>
                <th>Evidence</th>
                <th>Owner</th>
                <th>Priority</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id}>
                  <td className="min-w-64">
                    <Button
                      variant="ghost"
                      className="table-link h-auto whitespace-normal"
                      onClick={() => setDetailId(d.id)}
                    >
                      <span>
                        <span className="table-title block">{d.title}</span>
                        <span className="table-meta">
                          {d.id} · {d.connectors.join(", ")}
                        </span>
                      </span>
                    </Button>
                  </td>
                  <td>
                    <Badge>{d.classification}</Badge>
                  </td>
                  <td>
                    <Badge>{d.status}</Badge>
                  </td>
                  <td>{d.submissionIds.length} submissions</td>
                  <td className="whitespace-nowrap">{d.owner}</td>
                  <td>
                    <Badge>{d.priority}</Badge>
                  </td>
                  <td>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Open ${d.id}`}
                      onClick={() => setDetailId(d.id)}
                    >
                      <MoreHorizontal />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <Empty />}
        </div>
      </section>
      <Modal title={detail?.id ?? "Demand"} open={!!detail} onClose={() => setDetailId("")}>
        {detail && (
          <>
            <h2 className="text-xl font-semibold">{detail.title}</h2>
            <div className="flex gap-2">
              <Badge>{detail.status}</Badge>
              <Badge>{detail.classification}</Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              <GoldenCaseAction demandId={detail.id} />
              <Button variant="link" asChild>
                <Link to="/graduation">Graduation readiness</Link>
              </Button>
            </div>
            {lab.experiments.some((e) => e.demandId === detail.id) && (
              <Field label="Experiments">
                <div className="flex flex-wrap gap-2">
                  {lab.experiments
                    .filter((e) => e.demandId === detail.id)
                    .map((e) => (
                      <Link
                        key={e.id}
                        to="/experimentation"
                        search={{ id: e.id }}
                        className="text-primary underline"
                      >
                        {e.id} · {e.context}
                      </Link>
                    ))}
                </div>
              </Field>
            )}
            <Tabs
              tabs={["Overview", "Submissions", "AI entities", "History"]}
              value={tab}
              onChange={setTab}
            />
            {tab === "Overview" && (
              <>
                <Field label="Expected business outcome">
                  <textarea
                    className="studio-input"
                    rows={3}
                    defaultValue={detail.outcome}
                    key={detail.id}
                    onBlur={(e) => {
                      if (e.target.value !== detail.outcome)
                        update(detail, { outcome: e.target.value });
                    }}
                  />
                </Field>
                <div className="form-grid">
                  <Field label="Discovery status">
                    <Select
                      label="Demand discovery status"
                      value={detail.status}
                      onChange={(status) => update(detail, { status })}
                      options={demandStatuses}
                    />
                  </Field>
                  <Field label="Classification">
                    <Select
                      label="Demand classification"
                      value={detail.classification}
                      onChange={(classification) => update(detail, { classification })}
                      options={classifications}
                    />
                  </Field>
                  <Field label="Internal owner">
                    <Select
                      label="Demand owner"
                      value={detail.owner}
                      onChange={(owner) => update(detail, { owner })}
                      options={people}
                    />
                  </Field>
                  <Field label="Internal priority">
                    <Select
                      label="Demand priority"
                      value={detail.priority}
                      onChange={(p) =>
                        update(detail, {
                          priority: p === "High" ? "High" : p === "Low" ? "Low" : "Medium",
                        })
                      }
                      options={["High", "Medium", "Low"]}
                    />
                  </Field>
                </div>
                <Field label="Associated programs">
                  <div className="grid gap-2">
                    {domain.programs.map((p) => (
                      <label className="flex items-center gap-2 text-xs" key={p.id}>
                        <input
                          type="checkbox"
                          checked={detail.programIds.includes(p.id)}
                          onChange={(e) =>
                            update(detail, {
                              programIds: e.target.checked
                                ? [...detail.programIds, p.id]
                                : detail.programIds.filter((x) => x !== p.id),
                            })
                          }
                        />
                        {p.name}
                      </label>
                    ))}
                  </div>
                </Field>
                <p className="text-xs text-muted-foreground">
                  Validation and graduation are assessed per implementation context. Production
                  release is not performed here.
                </p>
              </>
            )}
            {tab === "Submissions" && (
              <>
                {domain.submissions
                  .filter((s) => detail.submissionIds.includes(s.id))
                  .map((s) => (
                    <div className="history-item" key={s.id}>
                      <div>
                        <p className="font-medium">{s.question}</p>
                        <p className="mt-2 text-[10px] text-muted-foreground">
                          {s.id} · {s.source} · {s.created.slice(0, 10)}
                        </p>
                      </div>
                    </div>
                  ))}
              </>
            )}
            {tab === "AI entities" && (
              <>
                <div className="reference-banner">
                  <Link2 size={14} />
                  <span>References to authoritative mock AI Studio IDs only.</span>
                </div>
                {detail.entityIds.map((eid) => {
                  const e = entities().find((e) => e.id === eid);
                  return (
                    <div key={eid} className="history-item">
                      <div className="flex-1">
                        <Link to="/discovery" search={{ id: eid }}>
                          {e?.name ?? eid}
                        </Link>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {eid} · {e?.kind ?? "Service unavailable"}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          update(detail, { entityIds: detail.entityIds.filter((x) => x !== eid) })
                        }
                      >
                        Unlink
                      </Button>
                    </div>
                  );
                })}
                <form
                  className="grid gap-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const eid = String(new FormData(e.currentTarget).get("entity"));
                    try {
                      ai.lifecycle(eid);
                      update(detail, { entityIds: [...new Set([...detail.entityIds, eid])] });
                      toast.success("Authoritative entity reference linked");
                      setError("");
                    } catch (e) {
                      setError(e instanceof Error ? e.message : "Link failed");
                    }
                  }}
                >
                  <select name="entity" className="studio-input" required>
                    <option value="">Select existing AI entity</option>
                    {entities()
                      .filter((e) => !detail.entityIds.includes(e.id))
                      .map((e) => (
                        <option value={e.id} key={e.id}>
                          {e.kind} · {e.name} · {e.id}
                        </option>
                      ))}
                  </select>
                  {error && <div className="inline-error">{error}</div>}
                  <Button type="submit">
                    <Link2 />
                    Link existing entity
                  </Button>
                </form>
                <Button asChild variant="outline">
                  <Link to="/discovery">
                    Explore AI entities
                    <Layers3 />
                  </Link>
                </Button>
              </>
            )}
            {tab === "History" && <History items={detail.history} />}
          </>
        )}
      </Modal>
    </>
  );
}
