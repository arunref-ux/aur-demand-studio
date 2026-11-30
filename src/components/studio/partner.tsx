import { useState } from "react";
import { Send, MessageSquarePlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useStudio } from "@/lib/studio/store";
import {
  MockExperimentationService,
  addFeedback,
  contributionKinds,
  feedbackTypes,
  identities,
  orgName,
  partnerCatalogue,
  partnerContributions,
  partnerEnvironments,
  partnerExperiments,
  partnerPrograms,
  partnerStatuses,
  partnerSubmit,
  permits,
  recordValidation,
  type PartnerExperiment,
} from "@/lib/studio/lab";
import { Badge, Empty, Field, PageHeader, Panel, Select } from "./shared";
import { DataTable, Facts, ResultView, TierLegend, errorText } from "./lab-ui";

function usePartner() {
  const studio = useStudio();
  return { ...studio, partner: studio.identity.kind === "partner" };
}
function Restricted() {
  return (
    <Empty
      title="Partner identity required"
      description="Select a partner demonstration identity in the top bar to view the Partner Workspace."
    />
  );
}

export function PartnerProgramsPage() {
  const { lab, domain, identity, partner, transact } = usePartner();
  if (!partner) return <Restricted />;
  const programs = partnerPrograms(lab, domain, identity);
  const admin = permits(identity, "partner.participants.manage");
  const team = identities.filter((i) => i.orgId === identity.orgId);
  return (
    <>
      <PageHeader
        title="My Programs"
        description={`Programs ${orgName(identity.orgId)} participates in.`}
      />
      <div className="grid gap-6">
        {programs.map((p) => (
          <Panel
            key={p.id}
            title={p.name}
            description={p.description}
            action={<Badge>{p.status}</Badge>}
          >
            <div className="grid gap-4 p-5">
              <Facts
                items={[
                  ["Objective", p.objective],
                  ["Connectors", p.connectors.join(", ")],
                ]}
              />
              <DataTable
                columns={["Approved test environment", "Connector", "Fixture", "Reference date"]}
                rows={partnerEnvironments(lab, identity, p.id).map((e) => [
                  e.name,
                  e.connectors.join(", "),
                  `${e.fixtureId} v${e.fixtureVersion}`,
                  e.referenceDate,
                ])}
              />
            </div>
          </Panel>
        ))}
        {admin && (
          <Panel
            title="Demonstration participants"
            description="Partner Administrator view of your organization's synthetic participants."
          >
            <DataTable
              columns={["Participant", "Roles", "Status", ""]}
              rows={team.map((m) => {
                const inactive = lab.inactiveIdentityIds.includes(m.id);
                return [
                  m.name,
                  m.roles.join(", "),
                  <Badge key="s">{inactive ? "Inactive" : "Active"}</Badge>,
                  m.id === identity.id ? (
                    "You"
                  ) : (
                    <Button
                      key="b"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        transact(({ lab }) => {
                          lab.inactiveIdentityIds = inactive
                            ? lab.inactiveIdentityIds.filter((x) => x !== m.id)
                            : [...lab.inactiveIdentityIds, m.id];
                        })
                      }
                    >
                      {inactive ? "Activate" : "Deactivate"}
                    </Button>
                  ),
                ];
              })}
            />
          </Panel>
        )}
      </div>
    </>
  );
}

export function ExplorePage({ catalogueItemId = "" }: { catalogueItemId?: string }) {
  const { lab, domain, identity, partner, transact } = usePartner();
  const programs = partner ? partnerPrograms(lab, domain, identity) : [];
  const [chosenProgram, setProgramId] = useState("");
  const programId = chosenProgram || programs[0]?.id || "";
  const catalogue = partner ? partnerCatalogue(lab, identity, programId) : [];
  const envs = partner ? partnerEnvironments(lab, identity, programId) : [];
  const initialItem = catalogue.find((c) => c.id === catalogueItemId);
  const [itemId, setItemId] = useState(initialItem?.id ?? "");
  const [chosenEnv, setEnvironmentId] = useState(initialItem?.environmentIds[0] ?? "");
  const environmentId = chosenEnv || envs[0]?.id || "";
  const [question, setQuestion] = useState(initialItem?.question ?? "");
  const [answerId, setAnswerId] = useState("");
  const [unsupported, setUnsupported] = useState("");
  const [error, setError] = useState("");
  if (!partner) return <Restricted />;
  const answer = partnerExperiments(lab, identity).find((e) => e.id === answerId);
  function ask() {
    try {
      const out = transact(({ lab, domain }) =>
        new MockExperimentationService(lab, domain).explore(identity, {
          programId,
          environmentId,
          question,
          ...(itemId ? { catalogueItemId: itemId } : {}),
        }),
      );
      setError("");
      if ("unsupported" in out) {
        setUnsupported(out.unsupported);
        setAnswerId("");
      } else {
        setUnsupported("");
        setAnswerId(out.experiment.id);
      }
    } catch (e) {
      setError(errorText(e));
    }
  }
  return (
    <>
      <PageHeader
        title="Explore with Aura"
        description="Ask questions against approved synthetic test environments. Answers are experimental."
      />
      <TierLegend />
      <Panel title="Ask a question">
        <div className="grid gap-4 p-5">
          <div className="form-grid">
            <Field label="Program">
              <Select
                label="Program"
                value={programId}
                options={programs.map((p) => p.id)}
                onChange={setProgramId}
              />
            </Field>
            <Field label="Test environment">
              <Select
                label="Test environment"
                value={environmentId}
                options={envs.map((e) => e.id)}
                onChange={setEnvironmentId}
              />
            </Field>
            <Field label="Curated question (optional)" full>
              <select
                aria-label="Curated question"
                className="studio-input"
                value={itemId}
                onChange={(e) => {
                  setItemId(e.target.value);
                  const c = catalogue.find((x) => x.id === e.target.value);
                  if (c) {
                    setQuestion(c.question);
                    if (c.environmentIds[0] && !c.environmentIds.includes(environmentId))
                      setEnvironmentId(c.environmentIds[0]);
                  }
                }}
              >
                <option value="">Ask my own question</option>
                {catalogue.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.question}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Your question" full>
              <input
                aria-label="Your question"
                className="studio-input"
                value={question}
                onChange={(e) => {
                  setQuestion(e.target.value);
                  setItemId("");
                }}
              />
            </Field>
          </div>
          {error && <div className="inline-error">{error}</div>}
          <div>
            <Button onClick={ask} disabled={!question.trim() || !environmentId}>
              <Send />
              Ask Aura (experimental)
            </Button>
          </div>
        </div>
      </Panel>
      {unsupported && (
        <div className="mt-6">
          <Panel title="Unsupported question">
            <div className="grid gap-3 p-5">
              <p className="text-sm">{unsupported}</p>
              <div>
                <Button
                  onClick={() => {
                    try {
                      transact(({ lab, domain }) =>
                        partnerSubmit(lab, domain, identity, {
                          text: question,
                          kind: "Question",
                          programId,
                          suggestedPriority: "Medium",
                          context:
                            "Submitted from Explore with Aura after an unsupported response.",
                        }),
                      );
                      toast.success("Submitted to Demand Studio as a new contribution");
                      setUnsupported("");
                    } catch (e) {
                      setError(errorText(e));
                    }
                  }}
                >
                  <MessageSquarePlus />
                  Submit as a new contribution
                </Button>
              </div>
            </div>
          </Panel>
        </div>
      )}
      {answer && (
        <div className="mt-6">
          <ExperimentReview exp={answer} />
        </div>
      )}
    </>
  );
}

function ExperimentReview({ exp }: { exp: PartnerExperiment }) {
  const { identity, transact } = useStudio();
  const run = exp.runs.at(-1);
  const [type, setType] = useState("Satisfactory");
  const [comments, setComments] = useState("");
  const [changes, setChanges] = useState("");
  const [error, setError] = useState("");
  if (!run) return null;
  const validator = permits(identity, "validation.business");
  const decided = exp.businessValidation.filter((v) => v.revisionId === run.id).at(-1);
  const act = (fn: () => void, msg: string) => {
    try {
      fn();
      setError("");
      setComments("");
      setChanges("");
      toast.success(msg);
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <Panel
      title={`${exp.id} · revision ${run.revision}`}
      description={`${exp.question} · ${exp.environmentId} · ${exp.fixture}`}
    >
      <div className="grid gap-5 p-5">
        <ResultView
          result={run.result}
          tier={run.validated ? "Validated" : "Experimental"}
          meta={`Data as of ${run.referenceDate}`}
        />
        {exp.runs.length > 1 && (
          <div className="text-xs text-muted-foreground">
            Earlier revisions:{" "}
            {exp.runs
              .slice(0, -1)
              .map((r) => `R${r.revision} (${r.ranAt.slice(0, 10)})`)
              .join(", ")}
          </div>
        )}
        {exp.feedback.length > 0 && (
          <DataTable
            columns={["Revision", "Reviewer", "Type", "Comments", "Requested changes"]}
            rows={exp.feedback.map((f) => [
              f.revisionId,
              f.reviewer,
              f.type,
              f.comments,
              f.requestedChanges || "—",
            ])}
          />
        )}
        <div className="form-grid">
          <Field label="Feedback type">
            <Select label="Feedback type" value={type} options={feedbackTypes} onChange={setType} />
          </Field>
          <Field label="Comments">
            <input
              aria-label="Feedback comments"
              className="studio-input"
              value={comments}
              onChange={(e) => setComments(e.target.value)}
            />
          </Field>
          <Field label="Requested improvement" full>
            <input
              aria-label="Requested improvement"
              className="studio-input"
              value={changes}
              onChange={(e) => setChanges(e.target.value)}
            />
          </Field>
        </div>
        {error && <div className="inline-error">{error}</div>}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() =>
              act(
                () =>
                  transact(({ lab }) =>
                    addFeedback(lab, identity, {
                      experimentId: exp.id,
                      revisionId: run.id,
                      type,
                      comments,
                      requestedChanges: changes,
                    }),
                  ),
                `Feedback sent for ${run.id}`,
              )
            }
          >
            Send feedback
          </Button>
          {validator && run.status === "Completed" && (
            <>
              <Button
                onClick={() =>
                  act(
                    () =>
                      transact(({ lab }) =>
                        recordValidation(lab, identity, {
                          experimentId: exp.id,
                          revisionId: run.id,
                          dimension: "Business validation",
                          decision: "Accepted",
                          comments,
                        }),
                      ),
                    "Business usefulness accepted",
                  )
                }
              >
                Accept business usefulness
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  act(
                    () =>
                      transact(({ lab }) =>
                        recordValidation(lab, identity, {
                          experimentId: exp.id,
                          revisionId: run.id,
                          dimension: "Business validation",
                          decision: "Changes Requested",
                          comments: comments || changes,
                        }),
                      ),
                    "Changes requested",
                  )
                }
              >
                Request changes
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  act(
                    () =>
                      transact(({ lab }) =>
                        recordValidation(lab, identity, {
                          experimentId: exp.id,
                          revisionId: run.id,
                          dimension: "Business validation",
                          decision: "Rejected",
                          comments,
                        }),
                      ),
                    "Business usefulness rejected",
                  )
                }
              >
                Reject
              </Button>
            </>
          )}
        </div>
        {decided && (
          <p className="text-xs text-muted-foreground">
            Your business validation for {run.id}: <Badge>{decided.decision}</Badge> by{" "}
            {decided.reviewer}. Data and technical validation are performed separately by Aurumi.
          </p>
        )}
      </div>
    </Panel>
  );
}

export function PartnerCataloguePage() {
  const { lab, identity, partner } = usePartner();
  if (!partner) return <Restricted />;
  const items = partnerCatalogue(lab, identity);
  return (
    <>
      <PageHeader
        title="Question Catalogue"
        description="Questions Aurumi has shared with your programs."
      />
      {items.length ? (
        <DataTable
          columns={["Question", "Business outcome", "Category", "Connectors", "Maturity"]}
          rows={items.map((c) => [
            <span key="q" className="table-title">
              {c.question}
            </span>,
            c.outcome,
            c.category,
            c.connectors.join(", "),
            <Badge key="m">{c.maturity}</Badge>,
          ])}
        />
      ) : (
        <Empty title="No shared questions" />
      )}
    </>
  );
}

export function ContributionsPage() {
  const { lab, domain, identity, partner, transact } = usePartner();
  const programs = partner ? partnerPrograms(lab, domain, identity) : [];
  const [f, setF] = useState({
    text: "",
    kind: "Question",
    programId: "",
    suggestedPriority: "Medium",
    context: "",
  });
  const [error, setError] = useState("");
  if (!partner) return <Restricted />;
  const list = partnerContributions(lab, domain, identity);
  return (
    <>
      <PageHeader
        title="My Contributions"
        description={`Questions and requirements submitted by ${orgName(identity.orgId)}. Visible only to your organization and Aurumi.`}
      />
      <Panel title="Submit a contribution">
        <div className="grid gap-4 p-5">
          <div className="form-grid">
            <Field label="Type">
              <Select
                label="Contribution type"
                value={f.kind}
                options={contributionKinds}
                onChange={(v) => setF({ ...f, kind: v })}
              />
            </Field>
            <Field label="Program">
              <Select
                label="Program"
                value={f.programId || programs[0]?.id || ""}
                options={programs.map((p) => p.id)}
                onChange={(v) => setF({ ...f, programId: v })}
              />
            </Field>
            <Field label="Question, outcome or requirement" full>
              <textarea
                aria-label="Contribution text"
                className="studio-input"
                rows={2}
                value={f.text}
                onChange={(e) => setF({ ...f, text: e.target.value })}
              />
            </Field>
            <Field label="Suggested priority">
              <Select
                label="Suggested priority"
                value={f.suggestedPriority}
                options={["High", "Medium", "Low"]}
                onChange={(v) => setF({ ...f, suggestedPriority: v })}
              />
            </Field>
            <Field label="Business context">
              <input
                className="studio-input"
                value={f.context}
                onChange={(e) => setF({ ...f, context: e.target.value })}
              />
            </Field>
          </div>
          {error && <div className="inline-error">{error}</div>}
          <div>
            <Button
              onClick={() => {
                try {
                  transact(({ lab, domain }) =>
                    partnerSubmit(lab, domain, identity, {
                      ...f,
                      programId: f.programId || programs[0]?.id || "",
                    }),
                  );
                  setF({ ...f, text: "", context: "" });
                  setError("");
                  toast.success("Contribution received");
                } catch (e) {
                  setError(errorText(e));
                }
              }}
            >
              Submit contribution
            </Button>
          </div>
        </div>
      </Panel>
      <div className="mt-6">
        <Panel title="Submitted">
          <DataTable
            columns={["Contribution", "Program", "Submitted", "Status"]}
            rows={list.map((c) => [
              <div key="q">
                <div className="table-title">{c.question}</div>
                <div className="table-meta">{c.context}</div>
              </div>,
              c.programName,
              `${c.created.slice(0, 10)} · ${c.submittedBy}`,
              <Badge key="s">
                {c.progress}
                {["In Development", "Available in Aura"].includes(c.progress) ? " · simulated" : ""}
              </Badge>,
            ])}
          />
        </Panel>
      </div>
    </>
  );
}

export function ReviewsPage() {
  const { lab, identity, partner } = usePartner();
  const [selected, setSelected] = useState("");
  if (!partner) return <Restricted />;
  const list = partnerExperiments(lab, identity).filter((e) => e.runs.length);
  const exp = list.find((e) => e.id === selected);
  return (
    <>
      <PageHeader
        title="My Reviews"
        description="Experimental answers assigned to your organization for review."
      />
      <TierLegend />
      <DataTable
        columns={["Experiment", "Context", "Latest revision", "Your business validation", ""]}
        rows={list.map((e) => {
          const last = e.runs.at(-1)!;
          const mine = e.businessValidation.filter((v) => v.revisionId === last.id).at(-1);
          return [
            <div key="q">
              <div className="table-title">{e.question}</div>
              <div className="table-meta">{e.id}</div>
            </div>,
            `${e.environmentId} · ${e.context}`,
            `R${last.revision} · ${last.ranAt.slice(0, 10)}`,
            <Badge key="b">{mine?.decision ?? "Pending"}</Badge>,
            <Button
              key="o"
              size="sm"
              variant="outline"
              onClick={() => setSelected(e.id)}
              aria-label={`Review ${e.id}`}
            >
              Review
            </Button>,
          ];
        })}
      />
      {exp && (
        <div className="mt-6">
          <ExperimentReview exp={exp} />
        </div>
      )}
    </>
  );
}

export function ProgressPage() {
  const { lab, domain, identity, partner } = usePartner();
  if (!partner) return <Restricted />;
  const list = partnerContributions(lab, domain, identity);
  const shown = partnerStatuses;
  return (
    <>
      <PageHeader
        title="Progress"
        description="Where your contributions stand. Engineering details and internal priorities are not shown."
      />
      <div className="metric-grid">
        {shown.map((s) => (
          <div key={s} className="metric-card">
            <div className="metric-value">{list.filter((c) => c.progress === s).length}</div>
            <div className="metric-label">{s}</div>
          </div>
        ))}
      </div>
      <p className="mb-4 text-xs text-muted-foreground">
        Downstream “In Development” and “Available in Aura” updates are explicitly simulated and
        published only to authorized organizations.
      </p>
      <DataTable
        columns={["Contribution", "Program", "Status"]}
        rows={list.map((c) => [
          c.question,
          c.programName,
          <Badge key="s">
            {c.progress}
            {["In Development", "Available in Aura"].includes(c.progress) ? " · simulated" : ""}
          </Badge>,
        ])}
      />
    </>
  );
}
