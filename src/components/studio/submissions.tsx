import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Plus,
  Upload,
  Download,
  Layers3,
  Link2,
  MoreHorizontal,
  Inbox,
  Check,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useStudio } from "@/lib/studio/store";
import {
  sources,
  makeSubmission,
  consolidate,
  linkSubmissions,
  submissionStatuses,
  people,
  connectors,
  id,
  stamp,
  type Submission,
} from "@/lib/studio/model";
import { parseCSV, duplicates, mockAuraFirehose } from "@/lib/studio/services";
import { Badge, Empty, Field, History, Modal, PageHeader, SearchBox, Select, Tabs } from "./shared";
export function SubmissionForm({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { domain, setDomain } = useStudio();
  const [error, setError] = useState("");
  const [source, setSource] = useState("Manual submission");
  function submit(form: HTMLFormElement) {
    const data = new FormData(form);
    try {
      const s = makeSubmission(String(data.get("question") ?? ""), {
        source,
        sourceRef: String(data.get("sourceRef") ?? ""),
        programId: String(data.get("program") ?? ""),
        connector: String(data.get("connector") ?? ""),
        context: String(data.get("context") ?? ""),
        partner: String(data.get("partner") ?? ""),
        suggestedPriority: String(data.get("suggestedPriority") ?? ""),
        visibility: source === "Partner submission" ? "Partner Private" : "Internal",
      });
      setDomain({ ...domain, submissions: [s, ...domain.submissions] });
      setError("");
      toast.success(`Submission ${s.id} received`);
      onClose();
      form.reset();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to create submission.");
    }
  }
  return (
    <Modal title="New submission" open={open} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(e.currentTarget);
        }}
        className="grid gap-5"
      >
        <div className="form-grid">
          <Field label="Original question or requirement *" full>
            <textarea
              className="studio-input"
              name="question"
              required
              rows={4}
              placeholder="What does the business need to know or do?"
            />
          </Field>
          <Field label="Source">
            <Select
              label="Submission source"
              value={source}
              onChange={setSource}
              options={sources}
            />
          </Field>
          <Field label="Source reference">
            <input
              className="studio-input"
              name="sourceRef"
              placeholder="Optional source reference"
            />
          </Field>
          <Field label="Demand program">
            <select name="program" className="studio-input">
              <option value="">Unassigned</option>
              {domain.programs
                .filter((p) => p.status !== "Archived")
                .map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </Field>
          <Field label="Connector / application">
            <select name="connector" className="studio-input">
              <option value="">Unspecified</option>
              {connectors.map((c) => (
                <option key={c}>{c}</option>
              ))}
              <option>Aurumi CRM</option>
            </select>
          </Field>
          {source === "Partner submission" && (
            <Field label="Partner organization">
              <input
                required
                name="partner"
                className="studio-input"
                placeholder="Synthetic organization only"
              />
            </Field>
          )}
          <Field label="Suggested priority">
            <select name="suggestedPriority" className="studio-input">
              <option value="">Not specified</option>
              <option>High</option>
              <option>Medium</option>
              <option>Low</option>
            </select>
          </Field>
          <Field label="Business context" full>
            <textarea
              name="context"
              className="studio-input"
              rows={2}
              placeholder="Optional context (synthetic data only)"
            />
          </Field>
        </div>
        <p className="text-xs text-muted-foreground">
          Visibility: {source === "Partner submission" ? "Partner Private" : "Internal"} · Submitted
          as Ananya Rao (synthetic internal user)
        </p>
        {error && <div className="inline-error">{error}</div>}
        <div className="actions justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">
            <Plus />
            Create submission
          </Button>
        </div>
      </form>
    </Modal>
  );
}
export function InboxPage({
  initialStatus = "All statuses",
  initialQuery = "",
}: {
  initialStatus?: string;
  initialQuery?: string;
}) {
  const { domain, setDomain, ai, operate } = useStudio();
  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState(initialStatus || "All statuses");
  const [source, setSource] = useState("All sources");
  const [program, setProgram] = useState("All programs");
  const [selected, setSelected] = useState<string[]>([]);
  const [create, setCreate] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [csv, setCsv] = useState("");
  const [importName, setImportName] = useState("");
  const [consolidateOpen, setConsolidateOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [detailId, setDetailId] = useState("");
  const [detailTab, setDetailTab] = useState("Details");
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const [error, setError] = useState("");
  const [utteranceOpen, setUtteranceOpen] = useState(false);
  const [curated, setCurated] = useState("");
  const [operationId, setOperationId] = useState("");
  const [intentOpen, setIntentOpen] = useState(false);
  const rows = domain.submissions.filter(
    (s) =>
      (!query ||
        `${s.question} ${s.id} ${s.sourceRef}`.toLowerCase().includes(query.toLowerCase())) &&
      (status === "All statuses" ||
        (status === "Awaiting triage"
          ? ["New", "Under Review"].includes(s.status)
          : s.status === status)) &&
      (source === "All sources" || s.source === source) &&
      (program === "All programs" || s.programId === program),
  );
  const detail = domain.submissions.find((s) => s.id === detailId);
  const preview = parseCSV(csv);
  function run(fn: () => void) {
    try {
      fn();
      setError("");
    } catch (e) {
      const message = e instanceof Error ? e.message : "Operation failed.";
      setError(message);
      toast.error(message);
    }
  }
  function updateSubmission(s: Submission, changes: Partial<Submission>) {
    setDomain({
      ...domain,
      submissions: domain.submissions.map((row) =>
        row.id === s.id
          ? {
              ...row,
              ...changes,
              history: [
                ...row.history,
                `${stamp().slice(0, 16).replace("T", " ")} · ${Object.entries(changes)
                  .map(([k, v]) => `${k}: ${v}`)
                  .join("; ")}`,
              ],
            }
          : row,
      ),
    });
  }
  function importFile(file: File | undefined) {
    if (!file) return;
    void file
      .text()
      .then((text) => {
        setCsv(text);
        setImportName(file.name);
      })
      .catch(() => setError("Could not read the CSV file."));
  }
  const checkbox = (s: Submission) => (
    <input
      type="checkbox"
      aria-label={`Select ${s.id}`}
      className="accent-primary"
      checked={selected.includes(s.id)}
      onChange={(e) =>
        setSelected((v) => (e.target.checked ? [...v, s.id] : v.filter((i) => i !== s.id)))
      }
    />
  );
  return (
    <>
      <PageHeader
        title="Demand Inbox"
        description="Capture original questions, preserve evidence, and shape meaningful demands."
      >
        <Button variant="outline" onClick={() => setImportOpen(true)}>
          <Upload />
          Import CSV
        </Button>
        <Button onClick={() => setCreate(true)}>
          <Plus />
          New submission
        </Button>
      </PageHeader>
      <div className="tabbar">
        <Button className="tab-button selected" variant="ghost">
          Submissions <Badge>{domain.submissions.length}</Badge>
        </Button>
        <Button asChild className="tab-button" variant="ghost">
          <Link to="/demands">
            Consolidated demands <Badge>{domain.demands.length}</Badge>
          </Link>
        </Button>
      </div>
      <section className="panel">
        <div className="filterbar">
          <SearchBox value={query} onChange={setQuery} placeholder="Search submissions…" />
          <Select
            label="Triage status"
            value={status}
            onChange={setStatus}
            options={["All statuses", "Awaiting triage", ...submissionStatuses]}
          />
          <Select
            label="Source filter"
            value={source}
            onChange={setSource}
            options={["All sources", ...sources]}
          />
          <select
            aria-label="Program filter"
            value={program}
            onChange={(e) => setProgram(e.target.value)}
            className="studio-input"
          >
            <option>All programs</option>
            {domain.programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <span className="ml-auto text-xs text-muted-foreground">{rows.length} submissions</span>
        </div>
        {selected.length > 0 && (
          <div className="filterbar bg-info-soft">
            <span className="mr-2 text-xs font-medium">{selected.length} selected</span>
            <Button size="sm" variant="outline" onClick={() => setConsolidateOpen(true)}>
              <Layers3 />
              Consolidate
            </Button>
            <Button size="sm" variant="outline" onClick={() => setLinkOpen(true)}>
              <Link2 />
              Link to demand
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setDuplicateOpen(true)}>
              <Sparkles />
              Potential duplicates
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setDomain({
                  ...domain,
                  submissions: domain.submissions.map((s) =>
                    selected.includes(s.id)
                      ? {
                          ...s,
                          status: "Under Review",
                          history: [...s.history, "Marked Under Review."],
                        }
                      : s,
                  ),
                });
                setSelected([]);
              }}
            >
              Mark under review
            </Button>
          </div>
        )}
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    aria-label="Select all visible submissions"
                    checked={rows.length > 0 && rows.every((s) => selected.includes(s.id))}
                    onChange={(e) => setSelected(e.target.checked ? rows.map((s) => s.id) : [])}
                  />
                </th>
                <th>Original question / requirement</th>
                <th>Source</th>
                <th>Connector</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Submitted</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id}>
                  <td>{checkbox(s)}</td>
                  <td className="min-w-64">
                    <Button
                      variant="ghost"
                      className="table-link h-auto whitespace-normal"
                      onClick={() => {
                        setDetailId(s.id);
                        setDetailTab("Details");
                      }}
                    >
                      <span>
                        <span className="table-title block">{s.question}</span>
                        <span className="table-meta">
                          {s.id} ·{" "}
                          {domain.programs.find((p) => p.id === s.programId)?.name ?? "Unassigned"}
                        </span>
                      </span>
                    </Button>
                  </td>
                  <td className="whitespace-nowrap text-muted-foreground">{s.source}</td>
                  <td className="whitespace-nowrap">{s.connector || "—"}</td>
                  <td>
                    <Badge>{s.status}</Badge>
                  </td>
                  <td>
                    <Badge tone={s.priority === "High" ? "amber" : ""}>{s.priority}</Badge>
                  </td>
                  <td className="whitespace-nowrap text-muted-foreground">
                    {s.created.slice(0, 10)}
                  </td>
                  <td>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Actions for ${s.id}`}
                      onClick={() => setDetailId(s.id)}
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
        <div className="flex items-center justify-between border-t px-5 py-4 text-[11px] text-muted-foreground">
          <span>
            Showing {rows.length} of {domain.submissions.length} submissions
          </span>
          <span>Original wording and attribution preserved</span>
        </div>
      </section>
      <SubmissionForm open={create} onClose={() => setCreate(false)} />
      <Modal title="Import submissions" open={importOpen} onClose={() => setImportOpen(false)}>
        <div className="grid gap-4">
          <p className="text-xs text-muted-foreground">
            CSV requires a question or requirement column. Repeated questions remain separate
            evidence records.
          </p>
          <input
            type="file"
            accept=".csv,text/csv"
            aria-label="Upload submissions CSV"
            onChange={(e) => importFile(e.target.files?.[0])}
            className="studio-input"
          />
          <textarea
            aria-label="CSV content"
            className="studio-input"
            rows={6}
            placeholder={'question\n"Which invoices are overdue?"\n"Why is our cash low?"'}
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
          />
          {csv && (
            <>
              <p className="text-xs font-medium">Preview: {preview.questions.length} valid rows</p>
              <div className="max-h-48 overflow-y-auto">
                {preview.questions.map((q, i) => (
                  <p key={i} className="border-b py-2 text-xs">
                    {i + 1}. {q}
                  </p>
                ))}
              </div>
              {preview.errors.map((err) => (
                <div className="inline-error" key={err}>
                  {err}
                </div>
              ))}
            </>
          )}
          <div className="actions justify-between">
            <Button
              variant="outline"
              onClick={() =>
                run(() => {
                  const items = mockAuraFirehose.importSynthetic();
                  setDomain({ ...domain, submissions: [...items, ...domain.submissions] });
                  toast.success(`${items.length} synthetic Aura submissions imported`);
                  setImportOpen(false);
                })
              }
            >
              <Download />
              Import mock Aura feed
            </Button>
            <Button
              disabled={!preview.questions.length || !!preview.errors.length}
              onClick={() => {
                const items = preview.questions.map((question) =>
                  makeSubmission(question, {
                    source: "Bulk import",
                    sourceRef: importName || "Pasted CSV",
                    programId: "PRG-001",
                  }),
                );
                setDomain({ ...domain, submissions: [...items, ...domain.submissions] });
                toast.success(`${items.length} submissions imported`);
                setCsv("");
                setImportOpen(false);
              }}
            >
              <Upload />
              Import {preview.questions.length} submissions
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        title="Create consolidated demand"
        open={consolidateOpen}
        onClose={() => setConsolidateOpen(false)}
      >
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            run(() => {
              setDomain(consolidate(domain, selected, String(data.get("title") ?? "")));
              setSelected([]);
              setConsolidateOpen(false);
              toast.success("Demand created; original submissions retained");
            });
          }}
        >
          <p className="text-xs text-muted-foreground">
            {selected.length} submissions will be linked to one business requirement.
          </p>
          <Field label="Business requirement *">
            <textarea
              name="title"
              required
              className="studio-input"
              defaultValue={domain.submissions.find((s) => selected.includes(s.id))?.question ?? ""}
              rows={3}
            />
          </Field>
          {error && <div className="inline-error">{error}</div>}
          <Button type="submit">
            <Layers3 />
            Create demand
          </Button>
        </form>
      </Modal>
      <Modal title="Link to existing demand" open={linkOpen} onClose={() => setLinkOpen(false)}>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            run(() => {
              setDomain(linkSubmissions(domain, selected, String(data.get("demand"))));
              setSelected([]);
              setLinkOpen(false);
              toast.success("Submissions linked to demand");
            });
          }}
        >
          <Field label="Consolidated demand">
            <select name="demand" className="studio-input">
              {domain.demands.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.id} · {d.title}
                </option>
              ))}
            </select>
          </Field>
          {error && <div className="inline-error">{error}</div>}
          <Button type="submit">
            <Link2 />
            Link submissions
          </Button>
        </form>
      </Modal>
      <Modal
        title="Potential duplicate submissions"
        open={duplicateOpen}
        onClose={() => setDuplicateOpen(false)}
      >
        <p className="text-xs text-muted-foreground">
          Deterministic word matching only. Similar submissions remain separate records.
        </p>
        {domain.submissions
          .filter(
            (s) =>
              !selected.includes(s.id) &&
              domain.submissions
                .filter((x) => selected.includes(x.id))
                .some(
                  (x) =>
                    duplicates(x.question, [
                      {
                        id: s.id,
                        kind: "Utterances",
                        name: s.question,
                        description: "",
                        status: "",
                        topicId: "",
                        intentIds: [],
                        coverage: {},
                        operationId: "",
                      },
                    ]).length,
                ),
          )
          .map((s) => (
            <div key={s.id} className="history-item">
              {s.id} · {s.question}
            </div>
          ))}
      </Modal>
      <Modal title={detail?.id ?? "Submission"} open={!!detail} onClose={() => setDetailId("")}>
        {detail && (
          <>
            <h2 className="text-lg font-semibold leading-7">{detail.question}</h2>
            <div className="flex gap-2">
              <Badge>{detail.status}</Badge>
              <Badge>{detail.visibility}</Badge>
            </div>
            <Tabs tabs={["Details", "History"]} value={detailTab} onChange={setDetailTab} />
            {detailTab === "History" ? (
              <History items={detail.history} />
            ) : (
              <>
                <dl className="detail-grid">
                  {[
                    ["Source", detail.source],
                    ["Source reference", detail.sourceRef || "—"],
                    ["Submitted by", detail.submittedBy],
                    ["Submitted", detail.created],
                    ["Partner organization", detail.partner || "—"],
                    ["Business context", detail.context || "—"],
                  ].map(([k, v]) => (
                    <div className="detail-field" key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
                <div className="form-grid">
                  <Field label="Triage status">
                    <Select
                      label="Submission status"
                      value={detail.status}
                      onChange={(status) => {
                        if (status === "Linked to Demand" && !detail.demandId) {
                          toast.error("Link this submission to a demand first.");
                          return;
                        }
                        updateSubmission(detail, { status });
                      }}
                      options={submissionStatuses}
                    />
                  </Field>
                  <Field label="Internal priority">
                    <Select
                      label="Internal priority"
                      value={detail.priority}
                      onChange={(priority) =>
                        updateSubmission(detail, {
                          priority:
                            priority === "High" ? "High" : priority === "Low" ? "Low" : "Medium",
                        })
                      }
                      options={["High", "Medium", "Low"]}
                    />
                  </Field>
                  <Field label="Owner">
                    <Select
                      label="Submission owner"
                      value={detail.owner || "Unassigned"}
                      onChange={(owner) =>
                        updateSubmission(detail, { owner: owner === "Unassigned" ? "" : owner })
                      }
                      options={["Unassigned", ...people]}
                    />
                  </Field>
                  <Field label="Demand program">
                    <select
                      className="studio-input"
                      value={detail.programId}
                      onChange={(e) => updateSubmission(detail, { programId: e.target.value })}
                    >
                      <option value="">Unassigned</option>
                      {domain.programs.map((p) => (
                        <option value={p.id} key={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <div className="actions">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSelected([detail.id]);
                      setLinkOpen(true);
                      setDetailId("");
                    }}
                  >
                    <Link2 />
                    Link to demand
                  </Button>
                  {!detail.demandId && (
                    <Button
                      variant="outline"
                      onClick={() => {
                        setSelected([detail.id]);
                        setConsolidateOpen(true);
                        setDetailId("");
                      }}
                    >
                      <Layers3 />
                      Create demand
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    onClick={() => {
                      setCurated(detail.question);
                      setOperationId(id("OP"));
                      setUtteranceOpen(true);
                    }}
                  >
                    <Sparkles />
                    Shortlist as utterance
                  </Button>
                  <Button
                    variant="outline"
                    disabled={!detail.demandId}
                    onClick={() => setIntentOpen(true)}
                  >
                    <Link2 />
                    Link existing intent
                  </Button>
                </div>
                {detail.demandId && (
                  <p className="text-xs text-muted-foreground">
                    Linked to {detail.demandId}. Intent references are stored on the consolidated
                    demand.
                  </p>
                )}
              </>
            )}
          </>
        )}
      </Modal>
      <Modal
        title="Curate an utterance"
        open={utteranceOpen}
        onClose={() => setUtteranceOpen(false)}
      >
        <p className="text-xs text-muted-foreground">
          Remove confidential identifiers before creating the curated example. The raw submission
          remains unchanged.
        </p>
        <textarea
          aria-label="Curated utterance"
          className="studio-input"
          rows={4}
          value={curated}
          onChange={(e) => setCurated(e.target.value)}
        />
        <Button
          onClick={() =>
            run(() => {
              operate((service) => {
                service.create("Utterances", curated, operationId);
              });
              if (detail)
                updateSubmission(detail, {
                  history: [...detail.history, "Shortlisted as a curated, unmapped utterance."],
                });
              setUtteranceOpen(false);
              toast.success("Draft unmapped utterance created in mock AI Studio");
            })
          }
        >
          <Plus />
          Create draft utterance
        </Button>
      </Modal>
      <Modal title="Link existing intent" open={intentOpen} onClose={() => setIntentOpen(false)}>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const intentId = String(new FormData(e.currentTarget).get("intent"));
            run(() => {
              ai.lifecycle(intentId);
              setDomain({
                ...domain,
                demands: domain.demands.map((d) =>
                  d.id === detail?.demandId
                    ? {
                        ...d,
                        entityIds: [...new Set([...d.entityIds, intentId])],
                        updated: stamp(),
                        history: [...d.history, `Linked authoritative intent ${intentId}.`],
                      }
                    : d,
                ),
              });
              setIntentOpen(false);
              toast.success("Existing authoritative intent linked");
            });
          }}
        >
          <Field label="Authoritative intent">
            <select className="studio-input" name="intent">
              {!ai.search && null}
              {(() => {
                try {
                  return ai.search("Intents").map((e) => (
                    <option value={e.id} key={e.id}>
                      {e.name} · {e.id}
                    </option>
                  ));
                } catch {
                  return <option value="">AI Studio unavailable</option>;
                }
              })()}
            </select>
          </Field>
          <Button type="submit">
            <Link2 />
            Link intent
          </Button>
        </form>
      </Modal>
    </>
  );
}
