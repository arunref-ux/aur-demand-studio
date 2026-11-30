import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Plus, Play, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useStudio } from "@/lib/studio/store";
import {
  MockExperimentationService,
  addFeedback,
  assignReview,
  compatibleMethods,
  contextStatus,
  publishReview,
  decisions,
  dimensions,
  feedbackTypes,
  methodName,
  methods,
  orgName,
  organizations,
  recordValidation,
  visibilities,
  type Experiment,
} from "@/lib/studio/lab";
import { Badge, Empty, Field, Modal, PageHeader, Panel, Select, Tabs } from "./shared";
import { DataTable, Facts, ResultView, errorText } from "./lab-ui";

import { GoldenCaseAction } from "./golden-cases";
export function ExperimentationPage({
  initialId = "",
  initialRevision = "",
}: {
  initialId?: string;
  initialRevision?: string;
}) {
  const { lab } = useStudio();
  const [selected, setSelected] = useState(initialId || lab.experiments[0]?.id || "");
  const [create, setCreate] = useState(false);
  useEffect(() => {
    if (initialId) setSelected(initialId);
  }, [initialId]);
  const exp = lab.experiments.find((e) => e.id === selected);
  return (
    <>
      <PageHeader
        title="Experimentation"
        description="Investigate demands against approved synthetic test environments. Answers are experimental."
      >
        <Button onClick={() => setCreate(true)}>
          <Plus />
          New experiment
        </Button>
      </PageHeader>
      <Panel
        title="Experiments"
        description={`${lab.experiments.length} experiments · deterministic mock experimentation service`}
      >
        <DataTable
          columns={[
            "Experiment",
            "Demand",
            "Environment",
            "Method",
            "Revisions",
            "Status",
            "Created by",
          ]}
          rows={lab.experiments.map((e) => [
            <button
              key="i"
              className="table-link"
              onClick={() => setSelected(e.id)}
              aria-label={`Open ${e.id}`}
            >
              <div className="table-title">{e.id}</div>
              <div className="table-meta">{e.question.slice(0, 60)}</div>
            </button>,
            e.demandId,
            `${e.environmentId} · ${e.context}`,
            methodName(e.methodId),
            String(e.runs.length),
            <Badge key="s">{e.status}</Badge>,
            `${e.createdBy} · ${orgName(e.createdByOrgId)}`,
          ])}
        />
      </Panel>
      <div className="mt-6">
        {exp ? (
          <Workbench key={exp.id} exp={exp} initialRevision={initialRevision} />
        ) : (
          <Empty title="No experiment selected" />
        )}
      </div>
      <NewExperiment open={create} onClose={() => setCreate(false)} onCreated={setSelected} />
    </>
  );
}

function Workbench({ exp, initialRevision }: { exp: Experiment; initialRevision: string }) {
  const { domain, lab, ai, evaluation, unavailable, transact, identity } = useStudio();
  const [tab, setTab] = useState("Response");
  const [revision, setRevision] = useState(initialRevision || exp.runs.at(-1)?.id || "");
  useEffect(() => {
    if (initialRevision) {
      setRevision(initialRevision);
      setTab("Response");
    }
  }, [initialRevision]);
  const [error, setError] = useState("");
  const demand = domain.demands.find((d) => d.id === exp.demandId);
  const run = exp.runs.find((r) => r.id === revision) ?? exp.runs.at(-1);
  const status = contextStatus(lab, exp.demandId, exp.context);
  let caseIds: string[] = [];
  try {
    caseIds = evaluation
      .coverage(exp.demandId, exp.context)
      .filter((c) => c.revisionId === run?.id)
      .map((c) => c.caseId);
  } catch {
    // Evaluation can be unavailable without interrupting the Workbench.
  }
  let entities: { id: string; name: string; status: string; coverage: Record<string, string> }[] =
    [];
  let entityError = "";
  try {
    entities = (demand?.entityIds ?? []).flatMap((id) => {
      const found = ai.search("Intents").find((e) => e.id === id);
      return found
        ? [{ id, name: found.name, status: ai.lifecycle(id), coverage: ai.coverage(id) }]
        : [];
    });
  } catch (e) {
    entityError = errorText(e);
  }
  const act = (fn: () => void, ok: string) => {
    try {
      fn();
      setError("");
      toast.success(ok);
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <Panel
      title={`Workbench · ${exp.id}`}
      description={`${exp.question} · ${exp.environmentId} (${exp.fixtureId} v${exp.fixtureVersion})`}
      action={
        <div className="flex flex-wrap gap-2">
          <Badge>{exp.status}</Badge>
          <GoldenCaseAction experimentId={exp.id} revisionId={run?.id ?? ""} />
        </div>
      }
    >
      <div className="grid gap-5 p-5">
        <Tabs
          tabs={[
            "Demand Context",
            "Configuration",
            "Response",
            "Feedback",
            "Revision History",
            "Validation",
          ]}
          value={tab}
          onChange={setTab}
        />
        {error && <div className="inline-error">{error}</div>}
        {tab === "Demand Context" && demand && (
          <div className="grid gap-4">
            <Facts
              items={[
                ["Requirement", demand.title],
                ["Expected business outcome", demand.outcome],
                ["Classification", demand.classification],
                ["Demand status", demand.status],
              ]}
            />
            <div className="text-[11px] font-semibold">
              Associated submissions (original wording)
            </div>
            <ul className="list-disc pl-5 text-xs leading-6">
              {domain.submissions
                .filter((s) => demand.submissionIds.includes(s.id))
                .map((s) => (
                  <li key={s.id}>
                    {s.id}: “{s.question}”
                  </li>
                ))}
            </ul>
            <div className="text-[11px] font-semibold">
              Linked AI Studio entities and connector maturity
            </div>
            {entityError || unavailable ? (
              <div className="inline-error">{entityError || "Mock AI Studio is unavailable."}</div>
            ) : entities.length ? (
              <DataTable
                columns={["Intent", "Lifecycle", "TallyPrime", "QuickBooks Online"]}
                rows={entities.map((e) => [
                  `${e.id} · ${e.name}`,
                  e.status,
                  e.coverage["TallyPrime"] ?? "Not Started",
                  e.coverage["QuickBooks Online"] ?? "Not Started",
                ])}
              />
            ) : (
              <p className="text-xs text-muted-foreground">
                No Intent or Business Skill is associated yet. Experiments can proceed before
                mapping.
              </p>
            )}
          </div>
        )}
        {tab === "Configuration" && (
          <Configuration
            exp={exp}
            onError={setError}
            onRun={(id) => {
              setRevision(id);
              setTab("Response");
            }}
          />
        )}
        {tab === "Response" &&
          (run ? (
            <>
              {exp.runs.length > 1 && (
                <Field label="Answer revision">
                  <Select
                    label="Answer revision"
                    value={run.id}
                    options={exp.runs.map((r) => r.id)}
                    onChange={setRevision}
                  />
                </Field>
              )}
              <div className="flex flex-wrap gap-2">
                <Button variant="link" asChild>
                  <Link to="/validations" search={{ revision: run.id }}>
                    Validation evidence
                  </Link>
                </Button>
                {caseIds.map((id) => (
                  <Button key={id} variant="link" asChild>
                    <Link to="/evaluation" search={{ id }}>
                      {id}
                    </Link>
                  </Button>
                ))}
              </div>
              <ResultView
                result={run.result}
                tier={
                  status.validated && status.revisionId === run.id ? "Validated" : "Experimental"
                }
                meta={`Revision ${run.revision} · ${methodName(run.methodId)} · ${run.fixtureId} v${run.fixtureVersion}${run.relatedFixtures.length ? ` + ${run.relatedFixtures.join(", ")}` : ""} · data as of ${run.referenceDate} · run ${run.ranAt.slice(0, 16).replace("T", " ")}`}
              />
            </>
          ) : (
            <Empty title="Not run yet" description="Run the experiment from Configuration." />
          ))}
        {tab === "Feedback" && <FeedbackTab exp={exp} onError={setError} />}
        {tab === "Revision History" && (
          <DataTable
            columns={[
              "Revision",
              "Method",
              "Configuration",
              "Fixture",
              "Run",
              "Status",
              "Feedback",
            ]}
            rows={[...exp.runs].reverse().map((r) => [
              <button
                key="r"
                className="table-link"
                onClick={() => {
                  setRevision(r.id);
                  setTab("Response");
                }}
              >
                <div className="table-title">{r.id}</div>
              </button>,
              methodName(r.methodId),
              Object.entries(r.parameters)
                .map(([k, v]) => `${k}=${v}`)
                .join(", ") || "Defaults",
              `${r.fixtureId} v${r.fixtureVersion}`,
              `${r.ranAt.slice(0, 16).replace("T", " ")} · ${r.ranBy}`,
              <Badge key="s">{r.status}</Badge>,
              lab.feedback
                .filter((f) => f.revisionId === r.id)
                .map((f) => `${f.type} (${f.reviewer})`)
                .join("; ") || "—",
            ])}
          />
        )}
        {tab === "Validation" && (
          <div className="grid gap-4">
            <p className="text-xs text-muted-foreground">
              Implementation context{" "}
              <strong>
                {exp.demandId} · {exp.context}
              </strong>
              . Validation applies to revision <strong>{status.revisionId || "—"}</strong>. Each
              dimension is independent.
            </p>
            <DataTable
              columns={["Dimension", "State", "Reviewer", "Comments"]}
              rows={status.states.map((s) => [
                s.dimension,
                <Badge key="b">{s.state}</Badge>,
                s.record ? `${s.record.reviewer} · ${orgName(s.record.reviewerOrgId)}` : "—",
                s.record?.comments || s.record?.justification || "—",
              ])}
            />
            {run && (
              <ValidationForm
                exp={exp}
                revisionId={status.revisionId}
                onDone={(msg) => act(() => undefined, msg)}
                onError={setError}
              />
            )}
            <ShareReview exp={exp} act={act} />
            {run && (
              <div className="grid gap-2">
                <Field label="Answer revision to share">
                  <Select
                    label="Answer revision to share"
                    value={run.id}
                    options={exp.runs.map((r) => r.id)}
                    onChange={setRevision}
                  />
                </Field>
                <div className="flex flex-wrap gap-2">
                  {organizations
                    .filter((o) => o.type !== "Internal")
                    .map((o) => {
                      const assigned = run.reviewOrgIds.includes(o.id);
                      return (
                        <Button
                          key={o.id}
                          size="sm"
                          variant="outline"
                          disabled={
                            assigned ||
                            identity.kind !== "internal" ||
                            exp.visibility !== "Program Shared" ||
                            run.status !== "Completed"
                          }
                          onClick={() =>
                            act(
                              () =>
                                transact(({ lab }) =>
                                  assignReview(lab, identity, exp.id, o.id, run.id),
                                ),
                              `${run.id} assigned to ${o.name} for review`,
                            )
                          }
                        >
                          <Share2 />
                          {assigned ? `Assigned · ${o.name}` : o.name}
                        </Button>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}

function Configuration({
  exp,
  onError,
  onRun,
}: {
  exp: Experiment;
  onError: (m: string) => void;
  onRun: (id: string) => void;
}) {
  const { transact, identity, lab } = useStudio();
  const [methodId, setMethodId] = useState(exp.methodId);
  const [source, setSource] = useState(exp.parameters["sourceEnvironmentId"] ?? "TALLY-IN-01");
  const method = methods.find((m) => m.id === methodId);
  function run() {
    try {
      const r = transact(({ lab, domain }) =>
        new MockExperimentationService(lab, domain).run(exp.id, identity, {
          methodId,
          parameters: method?.workflow ? { sourceEnvironmentId: source } : {},
        }),
      );
      onError("");
      toast.success(
        r.status === "Completed"
          ? `Revision ${r.revision} recorded`
          : `Revision ${r.revision} returned a limitation`,
      );
      onRun(r.id);
    } catch (e) {
      onError(errorText(e));
    }
  }
  return (
    <div className="grid gap-4">
      <Facts
        items={[
          ["Test environment", `${exp.environmentId} · ${exp.connectors.join(" + ")}`],
          ["Fixture", `${exp.fixtureId} v${exp.fixtureVersion}`],
          ["Submitted question", exp.question],
          ["Business context", exp.businessContext],
          ["Created", `${exp.created.slice(0, 16).replace("T", " ")} · ${exp.createdBy}`],
          ["Known limitations", exp.limitations.join(" ")],
        ]}
      />
      <div className="form-grid">
        <Field label="Experimental method">
          <Select
            label="Experimental method"
            value={methodId}
            options={compatibleMethods(exp.demandId).map((m) => m.id)}
            onChange={setMethodId}
          />
        </Field>
        {method?.workflow && (
          <Field label="Source accounting environment">
            <Select
              label="Source accounting environment"
              value={source}
              options={lab.environments
                .filter((e) => e.type !== "Simulated Workflow Environment")
                .map((e) => e.id)}
              onChange={setSource}
            />
          </Field>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {methodName(methodId)}. Running again creates a new revision; earlier answers are never
        overwritten.
      </p>
      <div>
        <Button onClick={run}>
          <Play />
          {exp.runs.length ? "Run as new revision" : "Run experiment"}
        </Button>
      </div>
    </div>
  );
}

function FeedbackTab({ exp, onError }: { exp: Experiment; onError: (m: string) => void }) {
  const { lab, transact, identity } = useStudio();
  const latest = exp.runs.at(-1)?.id ?? "";
  const [f, setF] = useState({
    revisionId: latest,
    type: "Improvement Suggested",
    rating: "",
    comments: "",
    requestedChanges: "",
    visibility: "Internal",
  });
  const list = lab.feedback.filter((x) => x.experimentId === exp.id);
  function save() {
    try {
      transact(({ lab }) =>
        addFeedback(lab, identity, {
          ...f,
          experimentId: exp.id,
          rating: f.rating ? Number(f.rating) : null,
        }),
      );
      setF({ ...f, comments: "", requestedChanges: "" });
      onError("");
      toast.success("Feedback recorded against " + f.revisionId);
    } catch (e) {
      onError(errorText(e));
    }
  }
  return (
    <div className="grid gap-4">
      {list.length ? (
        <DataTable
          columns={[
            "Revision",
            "Reviewer",
            "Type",
            "Rating",
            "Comments",
            "Requested changes",
            "Visibility",
          ]}
          rows={list.map((x) => [
            x.revisionId,
            `${x.reviewer} · ${orgName(x.reviewerOrgId)} (${x.reviewerRole})`,
            x.type,
            x.rating ?? "—",
            x.comments,
            x.requestedChanges || "—",
            x.visibility,
          ])}
        />
      ) : (
        <p className="text-xs text-muted-foreground">No feedback yet.</p>
      )}
      {exp.runs.length > 0 && (
        <div className="form-grid">
          <Field label="Revision reviewed">
            <Select
              label="Revision reviewed"
              value={f.revisionId}
              options={exp.runs.map((r) => r.id)}
              onChange={(v) => setF({ ...f, revisionId: v })}
            />
          </Field>
          <Field label="Feedback type">
            <Select
              label="Feedback type"
              value={f.type}
              options={feedbackTypes}
              onChange={(v) => setF({ ...f, type: v })}
            />
          </Field>
          <Field label="Rating (optional, 1–5)">
            <Select
              label="Rating"
              value={f.rating}
              options={["", "1", "2", "3", "4", "5"]}
              onChange={(v) => setF({ ...f, rating: v })}
            />
          </Field>
          <Field label="Visibility">
            <Select
              label="Feedback visibility"
              value={f.visibility}
              options={visibilities}
              onChange={(v) => setF({ ...f, visibility: v })}
            />
          </Field>
          <Field label="Comments" full>
            <textarea
              className="studio-input"
              rows={2}
              value={f.comments}
              onChange={(e) => setF({ ...f, comments: e.target.value })}
            />
          </Field>
          <Field label="Requested changes" full>
            <textarea
              className="studio-input"
              rows={2}
              value={f.requestedChanges}
              onChange={(e) => setF({ ...f, requestedChanges: e.target.value })}
            />
          </Field>
          <div>
            <Button onClick={save}>Add feedback</Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function ValidationForm({
  exp,
  revisionId,
  onDone,
  onError,
}: {
  exp: Experiment;
  revisionId: string;
  onDone: (msg: string) => void;
  onError: (m: string) => void;
}) {
  const { transact, identity } = useStudio();
  const [dimension, setDimension] = useState(dimensions[0] ?? "Business validation");
  const [decision, setDecision] = useState("Accepted");
  const [comments, setComments] = useState("");
  const [justification, setJustification] = useState("");
  if (!revisionId) return null;
  return (
    <div className="form-grid">
      <Field label="Dimension">
        <Select
          label="Validation dimension"
          value={dimension}
          options={dimensions}
          onChange={setDimension}
        />
      </Field>
      <Field label="Decision">
        <Select
          label="Validation decision"
          value={decision}
          options={decisions}
          onChange={setDecision}
        />
      </Field>
      <Field label="Comments" full>
        <input
          className="studio-input"
          aria-label="Validation comments"
          value={comments}
          onChange={(e) => setComments(e.target.value)}
        />
      </Field>
      {decision === "Not Applicable" && (
        <Field label="Justification (required)" full>
          <input
            className="studio-input"
            value={justification}
            onChange={(e) => setJustification(e.target.value)}
          />
        </Field>
      )}
      <div>
        <Button
          onClick={() => {
            try {
              transact(({ lab }) =>
                recordValidation(lab, identity, {
                  experimentId: exp.id,
                  revisionId,
                  dimension,
                  decision,
                  comments,
                  justification,
                }),
              );
              setComments("");
              onError("");
              onDone(`${dimension}: ${decision} recorded for ${revisionId}`);
            } catch (e) {
              onError(errorText(e));
            }
          }}
        >
          Record decision for {revisionId}
        </Button>
      </div>
    </div>
  );
}

function NewExperiment({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const { domain, lab, transact, identity } = useStudio();
  const [demandId, setDemandId] = useState("DEM-P01");
  const [environmentId, setEnvironmentId] = useState("TALLY-IN-01");
  const [methodId, setMethodId] = useState("MTH-AR-OVERDUE-1");
  const [question, setQuestion] = useState("Which customer invoices are overdue?");
  const [context, setContext] = useState("");
  const [source, setSource] = useState("TALLY-IN-01");
  const [error, setError] = useState("");
  const method = methods.find((m) => m.id === methodId);
  function create() {
    try {
      const id = transact(({ lab, domain }) => {
        const svc = new MockExperimentationService(lab, domain);
        const e = svc.create(identity, {
          demandId,
          environmentId,
          methodId,
          question,
          businessContext: context,
          parameters: method?.workflow ? { sourceEnvironmentId: source } : {},
        });
        svc.run(e.id, identity);
        return e.id;
      });
      toast.success(`${id} created and run`);
      setError("");
      onCreated(id);
      onClose();
    } catch (e) {
      setError(errorText(e));
    }
  }
  return (
    <Modal title="New experiment" open={open} onClose={onClose}>
      <div className="form-grid">
        <Field label="Demand">
          <Select
            label="Demand"
            value={demandId}
            options={domain.demands.map((d) => d.id)}
            onChange={(v) => {
              setDemandId(v);
              setMethodId(compatibleMethods(v)[0]?.id ?? "");
            }}
          />
        </Field>
        <Field label="Test environment">
          <Select
            label="Test environment"
            value={environmentId}
            options={lab.environments.map((e) => e.id)}
            onChange={setEnvironmentId}
          />
        </Field>
        <Field label="Approved experimental method" full>
          <Select
            label="Approved experimental method"
            value={methodId}
            options={compatibleMethods(demandId).map((m) => m.id)}
            onChange={setMethodId}
          />
        </Field>
        {method?.workflow && (
          <Field label="Source accounting environment">
            <Select
              label="Source environment"
              value={source}
              options={lab.environments
                .filter((e) => e.type !== "Simulated Workflow Environment")
                .map((e) => e.id)}
              onChange={setSource}
            />
          </Field>
        )}
        <Field label="Question" full>
          <input
            className="studio-input"
            aria-label="Experiment question"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
        </Field>
        <Field label="Parameters and business context" full>
          <input
            className="studio-input"
            value={context}
            onChange={(e) => setContext(e.target.value)}
          />
        </Field>
      </div>
      <p className="text-xs text-muted-foreground">
        {methodName(methodId)} · environment status:{" "}
        {lab.environments.find((e) => e.id === environmentId)?.status}
      </p>
      {!compatibleMethods(demandId).length && (
        <div className="inline-error">
          Unsupported: no approved experimental method addresses {demandId}. No answer can be
          generated for it.
        </div>
      )}
      {error && <div className="inline-error">{error}</div>}
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={create}>
          <Play />
          Create and run
        </Button>
      </div>
    </Modal>
  );
}

function ShareReview({ exp, act }: { exp: Experiment; act: (fn: () => void, ok: string) => void }) {
  const { transact, identity } = useStudio();
  const [curated, setCurated] = useState(exp.sharedQuestion);
  if (identity.kind !== "internal") return null;
  return (
    <div className="grid gap-2">
      <p className="text-[11px] text-muted-foreground">
        Review visibility: <Badge>{exp.visibility}</Badge>
        {exp.originOrgId
          ? ` · originates from a private ${orgName(exp.originOrgId)} contribution`
          : ""}
      </p>
      {exp.visibility !== "Program Shared" && (
        <div className="flex flex-wrap items-end gap-2">
          {exp.originOrgId && (
            <input
              className="studio-input min-w-0 flex-1"
              aria-label="Curated question for program review"
              placeholder="Curated question shown to other organizations"
              value={curated}
              onChange={(e) => setCurated(e.target.value)}
            />
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              act(
                () => transact(({ lab }) => publishReview(lab, identity, exp.id, curated)),
                `${exp.id} published for program review`,
              )
            }
          >
            <Share2 />
            Publish for program review
          </Button>
        </div>
      )}
    </div>
  );
}
