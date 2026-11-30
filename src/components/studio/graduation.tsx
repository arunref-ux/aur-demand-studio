import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Send, GraduationCap, RefreshCw, FileText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useStudio } from "@/lib/studio/store";
import { id } from "@/lib/studio/model";
import { applicableRun, organizations } from "@/lib/studio/lab";
import {
  createHandoff,
  submitHandoff,
  updateHandoff,
  publishProgress,
  readiness,
  graduated,
  graduationContexts,
  hasGraduationHistory,
  destinations,
  type Handoff,
  type Destination,
  type HandoffStatus,
} from "@/lib/studio/graduation";
import { GoldenCaseAction } from "./golden-cases";
import { Badge, Empty, Field, Modal, PageHeader, Panel, Select, Tabs } from "./shared";
import { DataTable, Facts, errorText } from "./lab-ui";
const views = [
  "Not Ready",
  "Ready for Handoff",
  "Handoff Drafts",
  "Submitted",
  "Accepted by Engineering",
  "In Development",
  "Released",
  "Returned for Clarification",
];
export function GraduationPage({ initialId = "" }: { initialId?: string }) {
  const { domain, lab, phase3, evaluation, ai, transact, identity } = useStudio();
  const [tab, setTab] = useState("Not Ready");
  const [selected, setSelected] = useState(initialId);
  useEffect(() => {
    setSelected(initialId);
  }, [initialId]);
  const [draft, setDraft] = useState<{ demandId: string; context: string } | null>(null);
  const [destination, setDestination] = useState<Destination>("AI Studio");
  const [kind, setKind] = useState<"Solution" | "Specification Gap">("Solution");
  const [dependencies, setDependencies] = useState("");
  const [functionality, setFunctionality] = useState("");
  const [sequencing, setSequencing] = useState("");
  const [requestId, setRequestId] = useState("");
  const [error, setError] = useState("");
  const rows = graduationContexts(domain, lab).map((c) => ({
    ...c,
    s: readiness(domain, lab, evaluation, ai, c.demandId, c.context, destination),
    graduated: graduated(phase3, c.demandId, c.context),
  }));
  const readyRows = rows.filter(
    (c) => !c.graduated && (tab === "Ready for Handoff" ? c.s.ready : !c.s.ready),
  );
  const handoffs = phase3.handoffs.filter((h) =>
    tab === "Handoff Drafts"
      ? ["Draft", "Ready"].includes(h.status)
      : tab === "Accepted by Engineering"
        ? h.status === "Accepted"
        : h.status === tab,
  );
  const selectedHandoff = phase3.handoffs.find((h) => h.id === selected);
  return (
    <>
      <PageHeader
        title="Graduation"
        description="Context-specific evaluation readiness and internal engineering handoffs."
      />
      <div className="reference-banner">
        <span>
          AI Studio and DevHarmony handoffs are mock integrations. Downstream development and
          release updates are simulated, not production publication.
        </span>
      </div>
      <Tabs tabs={views} value={tab} onChange={setTab} />
      {tab === "Not Ready" || tab === "Ready for Handoff" ? (
        <Panel
          title={tab}
          action={
            <Select
              label="Engineering destination"
              value={destination}
              options={[...destinations]}
              onChange={(v) => {
                if (v === "AI Studio" || v === "DevHarmony" || v === "Both") setDestination(v);
              }}
            />
          }
        >
          <DataTable
            columns={[
              "Demand / context",
              "AI entity IDs",
              "Validation",
              "Golden Cases",
              "Readiness",
              "Destination",
              "",
            ]}
            rows={readyRows.map((c) => {
              const current = applicableRun(lab, c.demandId, c.context);
              return [
                <div key="d">
                  <Link to="/demands" search={{ id: c.demandId }} className="table-title">
                    {c.demandId} · {c.title}
                  </Link>
                  <div className="table-meta">{c.context || "Context needed"}</div>
                </div>,
                domain.demands.find((d) => d.id === c.demandId)?.entityIds.join(", ") || "Workflow",
                <Badge key="v">{c.s.validated ? "Validated" : "Not Validated"}</Badge>,
                c.s.approved.map((x) => x.id).join(", ") || "No approved applicable case",
                c.s.ready ? (
                  <Badge key="r">Ready</Badge>
                ) : (
                  <ul key="r" className="list-disc pl-4 text-xs leading-6">
                    {c.s.blockers.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                ),
                destination,
                <div key="a" className="flex flex-col items-start gap-2">
                  <GoldenCaseAction
                    demandId={c.demandId}
                    {...(current
                      ? { experimentId: current.experiment.id, revisionId: current.run.id }
                      : {})}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setDraft(c);
                      setRequestId(id("REQ"));
                      setError("");
                      setKind(c.context ? "Solution" : "Specification Gap");
                      if (!c.context) setDestination("DevHarmony");
                    }}
                  >
                    <FileText />
                    Draft handoff
                  </Button>
                </div>,
              ];
            })}
          />
          {!readyRows.length && <Empty title="No contexts in this view" />}
        </Panel>
      ) : (
        <Panel title={tab}>
          <DataTable
            columns={[
              "Handoff",
              "Demand / context",
              "AI IDs",
              "Validation / Golden evidence",
              "Destination",
              "Status",
              "",
            ]}
            rows={handoffs.map((h) => [
              h.id,
              `${h.package.demandId} · ${h.package.context}`,
              h.package.entityIds.join(", ") || "Specification / workflow",
              `${h.package.revisionId} · ${h.package.goldenCaseIds.join(", ")}`,
              `${h.package.destination} · ${h.package.kind}`,
              <Badge key="s">{h.status}</Badge>,
              <Button
                key="o"
                size="sm"
                variant="outline"
                onClick={() => setSelected(h.id)}
                aria-label={`Open ${h.id}`}
              >
                Open package
              </Button>,
            ])}
          />
          {!handoffs.length && <Empty title="No handoffs in this view" />}
        </Panel>
      )}
      <Modal title="Engineering handoff draft" open={!!draft} onClose={() => setDraft(null)}>
        {draft && (
          <>
            <Facts
              items={[
                ["Demand", draft.demandId],
                ["Implementation context", draft.context],
              ]}
            />
            <Field label="Handoff type">
              <Select
                label="Handoff type"
                value={kind}
                options={["Solution", "Specification Gap"]}
                onChange={(v) => {
                  if (v === "Solution" || v === "Specification Gap") {
                    setKind(v);
                    if (v === "Specification Gap") setDestination("DevHarmony");
                  }
                }}
              />
            </Field>
            {kind === "Specification Gap" && (
              <Field label="Affected connector or application">
                <input
                  aria-label="Affected connector or application"
                  className="studio-input"
                  value={draft.context}
                  onChange={(e) => setDraft({ ...draft, context: e.target.value })}
                />
              </Field>
            )}
            <Field label="Engineering destination">
              <Select
                label="Draft engineering destination"
                value={destination}
                options={kind === "Specification Gap" ? ["DevHarmony"] : [...destinations]}
                onChange={(v) => {
                  if (v === "AI Studio" || v === "DevHarmony" || v === "Both") setDestination(v);
                }}
              />
            </Field>
            <Field label="Required data dependencies">
              <textarea
                aria-label="Required data dependencies"
                className="studio-input"
                value={dependencies}
                onChange={(e) => setDependencies(e.target.value)}
              />
            </Field>
            <Field label="Required application / connector functionality">
              <textarea
                aria-label="Required functionality"
                className="studio-input"
                value={functionality}
                onChange={(e) => setFunctionality(e.target.value)}
              />
            </Field>
            {destination === "Both" && (
              <Field label="Dependency sequencing">
                <textarea
                  aria-label="Dependency sequencing"
                  className="studio-input"
                  value={sequencing}
                  onChange={(e) => setSequencing(e.target.value)}
                />
              </Field>
            )}
            {kind === "Specification Gap" && (
              <Badge>Specification gap · not a graduated AI solution</Badge>
            )}
            {error && (
              <div role="alert" className="inline-error">
                {error}
              </div>
            )}
            <Button
              onClick={() => {
                try {
                  const h = transact(({ phase3, domain, lab, evaluation, ai }) =>
                    createHandoff(
                      phase3,
                      domain,
                      lab,
                      evaluation,
                      ai,
                      identity,
                      { ...draft, destination, kind, dependencies, functionality, sequencing },
                      requestId,
                    ),
                  );
                  setDraft(null);
                  setSelected(h.id);
                  setTab("Handoff Drafts");
                  toast.success("Handoff draft preserved. Engineering acceptance is separate.");
                } catch (e) {
                  setError(errorText(e));
                }
              }}
            >
              <FileText />
              Save draft
            </Button>
          </>
        )}
      </Modal>
      {selectedHandoff && (
        <HandoffDetail
          key={selectedHandoff.id}
          h={selectedHandoff}
          onClose={() => setSelected("")}
        />
      )}
    </>
  );
}
export function HandoffDetail({ h, onClose }: { h: Handoff; onClose: () => void }) {
  const { transact, identity, domain, lab, phase3, evaluation, ai } = useStudio();
  const [error, setError] = useState("");
  const [notes, setNotes] = useState("");
  const [orgId, setOrgId] = useState("ORG-NSA");
  const s = readiness(
    domain,
    lab,
    evaluation,
    ai,
    h.package.demandId,
    h.package.context,
    h.package.destination,
  );
  const allowed: HandoffStatus[] =
    h.status === "Draft"
      ? ["Ready", "Cancelled"]
      : h.status === "Ready"
        ? ["Cancelled"]
        : h.status === "Submitted"
          ? ["Accepted", "Returned for Clarification", "Cancelled"]
          : h.status === "Accepted"
            ? ["In Development", "Returned for Clarification"]
            : h.status === "In Development"
              ? ["Released", "Returned for Clarification"]
              : h.status === "Returned for Clarification"
                ? ["Cancelled"]
                : [];
  function act(fn: () => void) {
    try {
      fn();
      setError("");
    } catch (e) {
      setError(errorText(e));
    }
  }
  return (
    <Modal
      title={h.id}
      open
      onClose={onClose}
      description="Internal engineering package · Exact evidence snapshot · Mock downstream service"
    >
      <div className="flex flex-wrap gap-2">
        <Badge>{h.status}</Badge>
        <Badge>{h.package.kind}</Badge>
        <Badge>{h.package.destination}</Badge>
      </div>
      <Facts
        items={[
          ["Demand / Context", `${h.package.demandId} · ${h.package.context}`],
          ["Business requirement", h.package.requirement],
          ["Expected outcome", h.package.outcome],
          ["Program references", h.package.programIds.join(", ")],
          [
            "Approved sanitized source references",
            h.package.submissionRefs.map((s) => `${s.id}: ${s.approvedReference}`).join("; "),
          ],
          ["AI entity references", h.package.entityIds.join(", ")],
          ["Experiment / revision", `${h.package.experimentId} · ${h.package.revisionId}`],
          ["Validation evidence", h.package.validationIds.join(", ")],
          [
            "Approved Golden Case IDs",
            h.package.goldenReferences.map((c) => `${c.caseId} v${c.version}`).join(", "),
          ],
          ["Environment / fixture", `${h.package.environmentId} · ${h.package.fixtureRef}`],
          ["Supporting fixtures", h.package.supportingFixtures.join(", ")],
          ["Data dependencies", h.package.dependencies],
          ["Required functionality", h.package.functionality],
          ["Sequencing", h.package.sequencing],
          ["Limitations", h.package.limitations.join(" ")],
          ["Created", `${h.createdBy} · ${h.createdAt}`],
          ["Downstream reference", h.downstreamId || "Not submitted"],
        ]}
      />
      {(h.status === "Draft" || h.status === "Ready") && (
        <>
          {h.package.kind === "Solution" && !s.ready && (
            <ul className="list-disc pl-5 text-xs leading-6">
              {s.blockers.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          )}
          <Button
            onClick={() =>
              act(() => {
                const result = transact(({ phase3, domain, lab, evaluation, ai, handoff }) =>
                  submitHandoff(phase3, domain, lab, evaluation, ai, handoff, identity, h.id),
                );
                if (!result.submissionError)
                  toast.success("Submitted to mock engineering. Acceptance pending.");
              })
            }
          >
            {h.submissionError ? <RefreshCw /> : <Send />}
            {h.submissionError ? "Retry submission" : "Submit handoff"}
          </Button>
        </>
      )}
      {(error || h.submissionError) && (
        <div role="alert" className="inline-error">
          {error || h.submissionError}
        </div>
      )}
      {!!allowed.length && (
        <>
          <Field label="Internal engineering update / clarification">
            <textarea
              aria-label="Engineering update notes"
              className="studio-input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            {allowed.map((status) => (
              <Button
                key={status}
                variant="outline"
                onClick={() =>
                  act(() => {
                    transact(({ phase3, lab, handoff, ai, domain, evaluation }) =>
                      updateHandoff(
                        phase3,
                        lab,
                        handoff,
                        ai,
                        identity,
                        h.id,
                        status,
                        notes,
                        domain,
                        evaluation,
                      ),
                    );
                    toast.success(h.downstreamId ? `Simulated: ${status}` : `Draft: ${status}`);
                  })
                }
              >
                <GraduationCap />
                {h.downstreamId ? "Simulate" : "Mark draft"} {status}
              </Button>
            ))}
          </div>
        </>
      )}
      {["Accepted", "In Development", "Released", "Returned for Clarification"].includes(
        h.status,
      ) &&
        h.package.kind === "Solution" && (
          <div className="grid gap-2">
            <Field label="Publish simulated progress to organization">
              <Select
                label="Progress recipient"
                value={orgId}
                options={organizations.filter((o) => o.type !== "Internal").map((o) => o.id)}
                onChange={setOrgId}
              />
            </Field>
            <Button
              variant="outline"
              onClick={() =>
                act(() => {
                  transact(({ phase3, lab }) =>
                    publishProgress(phase3, lab, identity, h.id, orgId),
                  );
                  toast.success("Simulated progress published to the authorized organization.");
                })
              }
            >
              Publish simulated partner progress
            </Button>
          </div>
        )}
      <DataTable
        columns={["History", "By", "Notes"]}
        rows={h.history.map((x) => [`${x.status} · ${x.at}`, x.by, x.notes])}
      />
      <div className="flex flex-wrap gap-2">
        {h.package.submissionRefs.map(({ id }) => (
          <Button key={id} asChild variant="link">
            <Link to="/inbox" search={{ q: id }}>
              Submission {id}
            </Link>
          </Button>
        ))}
        <Button asChild variant="link">
          <Link to="/demands" search={{ id: h.package.demandId }}>
            Original Demand
          </Link>
        </Button>
        <Button asChild variant="link">
          <Link
            to="/experimentation"
            search={{ id: h.package.experimentId, revision: h.package.revisionId }}
          >
            Answer revision
          </Link>
        </Button>
        <Button asChild variant="link">
          <Link to="/validations" search={{ revision: h.package.revisionId }}>
            Validation history
          </Link>
        </Button>
        {h.package.goldenCaseIds.map((c) => (
          <Button key={c} asChild variant="link">
            <Link to="/evaluation" search={{ id: c }}>
              {c}
            </Link>
          </Button>
        ))}
        {h.package.entityIds.map((id) => (
          <Button key={id} asChild variant="link">
            <Link to="/discovery" search={{ id }}>
              {id}
            </Link>
          </Button>
        ))}
      </div>
      {phase3.handoffs.some(
        (other) =>
          other.id !== h.id &&
          other.package.demandId === h.package.demandId &&
          other.package.context === h.package.context,
      ) && <Badge>Prior and subsequent handoffs retained</Badge>}
    </Modal>
  );
}
export function GraduatedArchive() {
  const { phase3 } = useStudio();
  const [selected, setSelected] = useState("");
  const rows = phase3.handoffs.filter(hasGraduationHistory);
  const h = rows.find((h) => h.id === selected);
  return (
    <>
      <Panel
        title="Graduated implementation history"
        description="Context history, exact evidence and release status are retained; returned contexts re-enter discovery."
      >
        <DataTable
          columns={[
            "Demand / context",
            "Handoff",
            "Revision / Golden evidence",
            "Implementation / release",
            "",
          ]}
          rows={rows.map((h) => [
            `${h.package.demandId} · ${h.package.context}`,
            h.id,
            `${h.package.revisionId} · ${h.package.goldenCaseIds.join(", ")}`,
            <Badge key="s">{h.status} · simulated</Badge>,
            <Button key="o" variant="outline" size="sm" onClick={() => setSelected(h.id)}>
              Trace history
            </Button>,
          ])}
        />
        {!rows.length && <Empty title="No graduated implementation history" />}
      </Panel>
      {h && <HandoffDetail h={h} onClose={() => setSelected("")} />}
    </>
  );
}
