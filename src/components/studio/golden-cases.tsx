import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Plus, BadgeCheck, FileCheck2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useStudio } from "@/lib/studio/store";
import { id } from "@/lib/studio/model";
import { caseFromRevision } from "@/lib/studio/graduation";
import type { CaseInput, GoldenCase, GoldenDataset } from "@/lib/studio/evaluation";
import { Badge, Empty, Field, Modal, PageHeader, Panel, SearchBox, Select } from "./shared";
import { DataTable, Facts, errorText } from "./lab-ui";

export function GoldenCaseAction({
  experimentId = "",
  revisionId = "",
  demandId = "",
}: {
  experimentId?: string;
  revisionId?: string;
  demandId?: string;
}) {
  const { lab, identity } = useStudio();
  const [open, setOpen] = useState(false);
  const candidates = lab.experiments.filter(
    (e) =>
      e.runs.length > 0 &&
      (!demandId || e.demandId === demandId) &&
      (!experimentId || e.id === experimentId),
  );
  if (identity.kind !== "internal") return null;
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={!candidates.some((e) => e.runs.length)}
        onClick={() => setOpen(true)}
      >
        <Plus />
        Create Golden Case
      </Button>
      {open && (
        <CaseCreation
          experimentId={experimentId || candidates[0]?.id || ""}
          revisionId={revisionId}
          onClose={() => setOpen(false)}
          candidates={candidates.map((e) => e.id)}
        />
      )}
    </>
  );
}
function CaseCreation({
  experimentId,
  revisionId,
  candidates,
  onClose,
}: {
  experimentId: string;
  revisionId: string;
  candidates: string[];
  onClose: () => void;
}) {
  const { domain, lab, evaluation, transact, identity, ai } = useStudio();
  const [selected, setSelected] = useState(experimentId);
  const [rev, setRev] = useState(
    revisionId || lab.experiments.find((e) => e.id === experimentId)?.runs.at(-1)?.id || "",
  );
  const [input, setInput] = useState<CaseInput>(() =>
    caseFromRevision(domain, lab, experimentId, rev),
  );
  const [operationId] = useState(() => id("REQ"));
  const [error, setError] = useState("");
  let datasets: GoldenDataset[] = [];
  let entityIds: string[] = [];
  let serviceError = "";
  try {
    datasets = evaluation.datasets();
    entityIds = [...ai.search("Intents"), ...ai.search("Business Skills")].map((e) => e.id);
  } catch (e) {
    serviceError = errorText(e);
  }
  const selectRevision = (experiment: string, revision: string) => {
    setSelected(experiment);
    setRev(revision);
    setInput(caseFromRevision(domain, lab, experiment, revision));
  };
  return (
    <Modal
      title="Create Golden Case"
      open
      onClose={onClose}
      description="Mock AI Studio Evaluation · New cases start Draft, not verified ground truth."
    >
      <div className="form-grid">
        <Field label="Source experiment">
          <Select
            label="Golden source experiment"
            value={selected}
            options={candidates}
            onChange={(v) =>
              selectRevision(v, lab.experiments.find((e) => e.id === v)?.runs.at(-1)?.id || "")
            }
          />
        </Field>
        <Field label="Exact answer revision">
          <Select
            label="Golden source revision"
            value={rev}
            options={lab.experiments.find((e) => e.id === selected)?.runs.map((r) => r.id) ?? []}
            onChange={(v) => selectRevision(selected, v)}
          />
        </Field>
        <Field label="Evaluation target">
          <Select
            label="Evaluation target"
            value={input.target}
            options={["Intent", "Business Skill", "Workflow", "Limitation"]}
            onChange={(v) => {
              if (
                v === "Intent" ||
                v === "Business Skill" ||
                v === "Workflow" ||
                v === "Limitation"
              )
                setInput({ ...input, target: v });
            }}
          />
        </Field>
        <Field label="AI entity associations">
          <div className="grid gap-2">
            {entityIds.map((x) => (
              <label key={x} className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={[...input.intentIds, ...input.skillIds].includes(x)}
                  onChange={(e) => {
                    const key = x.startsWith("INT") ? "intentIds" : "skillIds";
                    setInput({
                      ...input,
                      [key]: e.target.checked
                        ? [...input[key], x]
                        : input[key].filter((i) => i !== x),
                    });
                  }}
                />
                {x}
              </label>
            ))}
          </div>
        </Field>
      </div>
      <Facts
        items={[
          ["Source Demand / Context", `${input.demandId} · ${input.context}`],
          ["Input question", input.question],
          [
            "Fixture / reference date",
            `${input.fixtureId}@${input.fixtureVersion} · ${input.referenceDate}`,
          ],
          ["Environment", input.environmentId],
          ["Supporting fixtures", input.supportingFixtures.join(", ")],
          ["Parameters", JSON.stringify(input.parameters)],
          ["Validation evidence IDs", input.validationIds.join(", ")],
          ["Source evidence", input.sourceEvidence?.join("; ") ?? ""],
          ["Utterance IDs", input.utteranceIds.join(", ")],
          ["Assumptions", input.assumptions.join(" ")],
          ["Limitations", input.limitations.join(" ")],
        ]}
      />
      <Field label="Expected structured results">
        <textarea
          aria-label="Expected structured results"
          className="studio-input font-mono text-xs"
          rows={7}
          value={input.expectedResults}
          onChange={(e) => setInput({ ...input, expectedResults: e.target.value })}
        />
      </Field>
      <Field label="Expected business interpretation">
        <textarea
          aria-label="Expected business interpretation"
          className="studio-input"
          rows={3}
          value={input.interpretation}
          onChange={(e) => setInput({ ...input, interpretation: e.target.value })}
        />
      </Field>
      <Field label="Evaluation criteria">
        <textarea
          aria-label="Evaluation criteria"
          className="studio-input"
          rows={2}
          value={input.criteria}
          onChange={(e) => setInput({ ...input, criteria: e.target.value })}
        />
      </Field>
      <Field label="Golden Dataset associations">
        <div className="grid gap-2">
          {datasets.map((d) => (
            <label key={d.id} className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={input.datasetIds.includes(d.id)}
                onChange={(e) =>
                  setInput({
                    ...input,
                    datasetIds: e.target.checked
                      ? [...input.datasetIds, d.id]
                      : input.datasetIds.filter((x) => x !== d.id),
                  })
                }
              />
              {d.name}
            </label>
          ))}
        </div>
      </Field>
      <label className="flex items-center gap-2 text-xs">
        <input
          type="checkbox"
          aria-label="Human reviewed expected outcomes"
          checked={input.humanReviewed}
          onChange={(e) => setInput({ ...input, humanReviewed: e.target.checked })}
        />
        I reviewed the expected outcomes; independent approval is still required.
      </label>
      {error && (
        <div role="alert" className="inline-error">
          {error}
        </div>
      )}
      {serviceError && (
        <div role="alert" className="inline-error">
          {serviceError}
        </div>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          onClick={() => {
            try {
              const c = transact(({ evaluation, phase3 }) => {
                const c = evaluation.createCase(identity, input, operationId);
                phase3.caseRefs = [...new Set([...phase3.caseRefs, c.id])];
                return c;
              });
              toast.success(`${c.id} created as Draft`);
              onClose();
            } catch (e) {
              setError(errorText(e));
            }
          }}
        >
          <FileCheck2 />
          Create Draft case
        </Button>
      </div>
    </Modal>
  );
}

export function EvaluationPage({ initialId = "" }: { initialId?: string }) {
  const { evaluation, domain, transact, identity } = useStudio();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(initialId);
  useEffect(() => {
    setSelected(initialId);
  }, [initialId]);
  const [datasetOpen, setDatasetOpen] = useState(false);
  const [name, setName] = useState("");
  const [objective, setObjective] = useState("");
  const [requestId, setRequestId] = useState("");
  const [error, setError] = useState("");
  let cases: GoldenCase[] = [],
    datasets: GoldenDataset[] = [];
  let unavailable = "";
  try {
    cases = evaluation.cases(query);
    datasets = evaluation.datasets();
  } catch (e) {
    unavailable = errorText(e);
  }
  let chosen: GoldenCase | undefined;
  if (selected && !unavailable) {
    try {
      chosen = evaluation.case(selected);
    } catch (e) {
      unavailable = errorText(e);
    }
  }
  return (
    <>
      <PageHeader
        title="Golden Evaluation Cases"
        description="AI Studio Evaluation · Mock authoritative cases and dataset references."
      >
        <GoldenCaseAction />
        <Button
          variant="outline"
          onClick={() => {
            setRequestId(id("REQ"));
            setDatasetOpen(true);
          }}
        >
          <Plus />
          Draft dataset
        </Button>
      </PageHeader>
      <div className="reference-banner">
        <span>
          Draft expected outcomes are unverified. Golden approval is an independent internal AI
          Studio Evaluation operation.
        </span>
        <Badge>Mock integration</Badge>
      </div>
      {unavailable && (
        <div role="alert" className="inline-error mb-4">
          {unavailable}
        </div>
      )}
      <Panel
        title="Evaluation cases"
        action={<SearchBox value={query} onChange={setQuery} placeholder="Search Golden Cases…" />}
      >
        <DataTable
          columns={["Case", "Source", "Context / Fixture", "Status", "Datasets", ""]}
          rows={cases.map((c) => [
            c.id,
            `${c.demandId} · ${c.revisionId}`,
            `${c.context} · ${c.fixtureId}@${c.fixtureVersion}`,
            <Badge key="s">{c.status}</Badge>,
            c.datasetIds.join(", "),
            <Button
              key="o"
              size="sm"
              variant="outline"
              onClick={() => setSelected(c.id)}
              aria-label={`Open ${c.id}`}
            >
              Review
            </Button>,
          ])}
        />
        {!cases.length && !unavailable && (
          <Empty
            title="No evaluation cases"
            description="No Golden Cases match the current selection."
          />
        )}
      </Panel>
      <div className="mt-6">
        <Panel
          title="Golden Datasets"
          description="Multiple Intents, skills, connectors and targets can share one dataset."
        >
          <DataTable
            columns={["Dataset", "Objective", "Version / lifecycle", "Case references"]}
            rows={datasets.map((d) => [
              <div key="n">
                <strong>{d.name}</strong>
                <div className="table-meta">
                  {d.id} · {d.domain}
                </div>
              </div>,
              d.objective,
              `${d.version} · ${d.status}`,
              d.caseIds.join(", ") || "—",
            ])}
          />
        </Panel>
      </div>
      {chosen && (
        <CaseDetail
          key={chosen.id}
          c={chosen}
          datasets={datasets}
          onClose={() => setSelected("")}
        />
      )}
      <Modal title="Draft Golden Dataset" open={datasetOpen} onClose={() => setDatasetOpen(false)}>
        <Field label="Dataset name">
          <input
            aria-label="Dataset name"
            className="studio-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="Evaluation objective">
          <textarea
            aria-label="Dataset objective"
            className="studio-input"
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
          />
        </Field>
        {error && <div className="inline-error">{error}</div>}
        <Button
          onClick={() => {
            try {
              transact(({ evaluation }) =>
                evaluation.createDataset(
                  identity,
                  { name, objective, description: objective },
                  requestId,
                ),
              );
              setDatasetOpen(false);
              setError("");
            } catch (e) {
              setError(errorText(e));
            }
          }}
        >
          Create Draft dataset
        </Button>
      </Modal>
      <div className="mt-6 flex flex-wrap gap-2">
        {domain.demands
          .filter((d) => d.id.startsWith("DEM-P"))
          .map((d) => (
            <Button key={d.id} variant="link" asChild>
              <Link to="/demands" search={{ id: d.id }}>
                {d.id} · {d.title}
              </Link>
            </Button>
          ))}
      </div>
    </>
  );
}
function CaseDetail({
  c,
  datasets,
  onClose,
}: {
  c: GoldenCase;
  datasets: GoldenDataset[];
  onClose: () => void;
}) {
  const { transact, identity, phase3 } = useStudio();
  const [verified, setVerified] = useState(false);
  const [evidence, setEvidence] = useState("");
  const [error, setError] = useState("");
  const [expected, setExpected] = useState(c.expectedResults);
  const [interpretation, setInterpretation] = useState(c.interpretation);
  const [criteria, setCriteria] = useState(c.criteria);
  const [revRequest] = useState(() => id("REQ"));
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
      title={c.id}
      open
      onClose={onClose}
      description="Mock AI Studio Evaluation · Internal artifact"
    >
      <div className="flex flex-wrap gap-2">
        <Badge>{c.status}</Badge>
        <Badge>Version {c.version}</Badge>
        {c.supersedesId && <Badge>Revises {c.supersedesId}</Badge>}
      </div>
      <Facts
        items={[
          ["Source Demand", c.demandId],
          ["Experiment / revision", `${c.experimentId} · ${c.revisionId}`],
          ["Source evidence", c.sourceEvidence?.join("; ") ?? ""],
          [
            "Target / AI IDs",
            `${c.target} · ${[...c.intentIds, ...c.utteranceIds, ...c.skillIds].join(", ")}`,
          ],
          ["Context / connectors", `${c.context} · ${c.connectorRefs.join(", ")}`],
          ["Environment / fixture", `${c.environmentId} · ${c.fixtureId}@${c.fixtureVersion}`],
          ["Supporting fixtures", c.supportingFixtures.join(", ")],
          ["Input / parameters", `${c.question} · ${JSON.stringify(c.parameters)}`],
          ["Reference date", c.referenceDate],
          ["Validation evidence", c.validationIds.join(", ")],
          [
            "Verification",
            c.verification
              ? `${c.verification.by}: ${c.verification.evidence}`
              : "Not independently verified",
          ],
          ["Assumptions", c.assumptions.join(" ")],
          ["Limitations", c.limitations.join(" ")],
        ]}
      />
      <Field label="Expected results">
        <textarea
          aria-label="Case expected results"
          className="studio-input font-mono text-xs"
          rows={7}
          value={expected}
          onChange={(e) => setExpected(e.target.value)}
        />
      </Field>
      <Field label="Business interpretation">
        <textarea
          className="studio-input"
          value={interpretation}
          onChange={(e) => setInterpretation(e.target.value)}
        />
      </Field>
      <Field label="Evaluation criteria">
        <textarea
          className="studio-input"
          value={criteria}
          onChange={(e) => setCriteria(e.target.value)}
        />
      </Field>
      <Button
        variant="outline"
        onClick={() =>
          act(() => {
            transact(({ evaluation, phase3 }) => {
              const next = evaluation.revise(
                identity,
                c.id,
                { expectedResults: expected, interpretation, criteria },
                revRequest,
              );
              phase3.caseRefs.push(next.id);
            });
            toast.success("New Draft revision created; the original reference remains unchanged.");
          })
        }
      >
        Create revised Draft
      </Button>
      <Field label="Dataset associations">
        <div className="grid gap-2">
          {datasets.map((d) => (
            <label key={d.id} className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={c.datasetIds.includes(d.id)}
                disabled={c.datasetIds.includes(d.id)}
                onChange={() =>
                  act(() => {
                    transact(({ evaluation }) => evaluation.associate(identity, c.id, [d.id]));
                  })
                }
              />
              {d.name}
            </label>
          ))}
        </div>
      </Field>
      {c.status === "Draft" && (
        <Button
          onClick={() =>
            act(() => {
              transact(({ evaluation }) => evaluation.review(identity, c.id));
            })
          }
        >
          Send for independent review
        </Button>
      )}
      {c.status === "Under Review" && (
        <>
          <Field label="Independent verification evidence">
            <textarea
              aria-label="Independent verification evidence"
              className="studio-input"
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
            />
          </Field>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              aria-label="Independently verified expected outcomes"
              checked={verified}
              onChange={(e) => setVerified(e.target.checked)}
            />
            I independently verified expected outcomes against the evidence.
          </label>
          <Button
            onClick={() =>
              act(() => {
                transact(({ evaluation }) =>
                  evaluation.approve(identity, c.id, verified, evidence),
                );
              })
            }
          >
            <BadgeCheck />
            Approve through mock Evaluation
          </Button>
        </>
      )}
      {c.status !== "Archived" && (
        <Button
          variant="outline"
          onClick={() =>
            act(() => {
              transact(({ evaluation }) => evaluation.archive(identity, c.id));
            })
          }
        >
          Archive evaluation case
        </Button>
      )}
      {error && (
        <div role="alert" className="inline-error">
          {error}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="link" asChild>
          <Link to="/demands" search={{ id: c.demandId }}>
            Source Demand
          </Link>
        </Button>
        {c.revisionId && (
          <>
            <Button variant="link" asChild>
              <Link to="/experimentation" search={{ id: c.experimentId, revision: c.revisionId }}>
                Exact answer revision
              </Link>
            </Button>
            <Button variant="link" asChild>
              <Link to="/validations" search={{ revision: c.revisionId }}>
                Validation evidence
              </Link>
            </Button>
          </>
        )}
        {phase3.handoffs
          .filter((h) => h.package.goldenCaseIds.includes(c.id))
          .map((h) => (
            <Button key={h.id} variant="link" asChild>
              <Link to="/graduation" search={{ id: h.id }}>
                {h.id} · {h.status}
              </Link>
            </Button>
          ))}
        <Button variant="link" asChild>
          <Link to="/graduation">Graduation readiness</Link>
        </Button>
      </div>
    </Modal>
  );
}
