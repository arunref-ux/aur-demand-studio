import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Plug,
  ShieldCheck,
  Server,
  Info,
  Users,
  ExternalLink,
  Download,
  Clock3,
  Archive,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStudio } from "@/lib/studio/store";
import { people } from "@/lib/studio/model";
import { mockDevHarmony } from "@/lib/studio/services";
import { GraduatedArchive } from "./graduation";
import { Badge, Empty, PageHeader, Panel, Tabs } from "./shared";
export function AdministrationPage() {
  const {
    domain,
    unavailable,
    setUnavailable,
    evaluationUnavailable,
    engineeringUnavailable,
    setEvaluationUnavailable,
    setEngineeringUnavailable,
  } = useStudio();
  const [tab, setTab] = useState("Integrations");
  return (
    <>
      <PageHeader
        title="Administration"
        description="Internal reference configuration, synthetic participants, and mock integration health."
      />
      <Tabs
        tabs={[
          "Integrations",
          "Internal users",
          "Partner organizations",
          "Program participants",
          "Configuration",
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "Integrations" && (
        <>
          <div className="reference-banner">
            <Info size={16} />
            <span>
              <strong>Mock services only.</strong> No live TallyPrime, QuickBooks, Aura or AI Studio
              connectivity is configured.
            </span>
          </div>
          <Panel
            title="Service integrations"
            description="Replaceable contracts for the Aurumi ecosystem"
          >
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Service</th>
                    <th>Authority / purpose</th>
                    <th>Status</th>
                    <th>Configuration</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["AI Studio", "Topics, Intents, Utterances and Business Skills"],
                    ["DevHarmony", "Read-only application, connector and permission references"],
                    ["Aura Firehose", "Synthetic question intake with source attribution"],
                    ["Experimentation", "Synthetic experiment runs and revision history"],
                    ["Evaluation", "Authoritative mock Golden Cases and Golden Datasets"],
                    [
                      "Engineering handoff",
                      "Mock AI Studio / DevHarmony submission and downstream statuses",
                    ],
                  ].map(([name, purpose]) => (
                    <tr key={name}>
                      <td className="font-medium">
                        <span className="flex items-center gap-2">
                          <Plug size={15} className="text-primary" />
                          {name}
                        </span>
                      </td>
                      <td>{purpose}</td>
                      <td>
                        <Badge
                          tone={
                            (name === "AI Studio" && unavailable) ||
                            (name === "Evaluation" && evaluationUnavailable) ||
                            (name === "Engineering handoff" && engineeringUnavailable)
                              ? "red"
                              : "green"
                          }
                        >
                          {(name === "AI Studio" && unavailable) ||
                          (name === "Evaluation" && evaluationUnavailable) ||
                          (name === "Engineering handoff" && engineeringUnavailable)
                            ? "Unavailable"
                            : "Mock · Available"}
                        </Badge>
                      </td>
                      <td>
                        {["AI Studio", "Evaluation", "Engineering handoff"].includes(name ?? "") ? (
                          <label className="flex items-center gap-2 text-xs">
                            <input
                              type="checkbox"
                              role="switch"
                              aria-label={`Simulate ${name} unavailability`}
                              checked={
                                name === "AI Studio"
                                  ? unavailable
                                  : name === "Evaluation"
                                    ? evaluationUnavailable
                                    : engineeringUnavailable
                              }
                              onChange={(e) =>
                                (name === "AI Studio"
                                  ? setUnavailable
                                  : name === "Evaluation"
                                    ? setEvaluationUnavailable
                                    : setEngineeringUnavailable)(e.target.checked)
                              }
                            />
                            Simulate unavailability
                          </label>
                        ) : (
                          <span className="text-muted-foreground">
                            {"Read-only mock configuration"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          <div className="mt-6">
            <Panel
              title="DevHarmony references"
              description="DevHarmony remains the authoritative owner of permission definitions."
            >
              <div className="detail-grid p-5">
                <div className="detail-field">
                  <dt>Applications</dt>
                  <dd>{mockDevHarmony.applications().join(", ")}</dd>
                </div>
                <div className="detail-field">
                  <dt>Connectors</dt>
                  <dd>{mockDevHarmony.connectors().join(", ")}</dd>
                </div>
                <div className="detail-field span-full">
                  <dt>
                    Illustrative permission references (not enforced production authorization)
                  </dt>
                  <dd>{mockDevHarmony.permissions().join(" · ")}</dd>
                </div>
              </div>
            </Panel>
          </div>
        </>
      )}
      {tab === "Internal users" && (
        <Panel title="Synthetic internal users">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Illustrative role</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {people.map((p, i) => (
                <tr key={p}>
                  <td>{p}</td>
                  <td>{i === 0 ? "Program owner" : "Discovery contributor"}</td>
                  <td>
                    <Badge tone="blue">Synthetic identity</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}
      {tab === "Partner organizations" && (
        <Panel
          title="Illustrative partner organizations"
          description="Synthetic partner workspace; production authentication is not implemented."
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Organization</th>
                <th>Domain</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["Northstar Advisory", "Financial advisory"],
                ["Meridian Partners", "Business consulting"],
                ["Cedar Hospitality", "Hospitality"],
              ].map(([name, domain]) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td>{domain}</td>
                  <td>
                    <Badge>Synthetic · Phase 2 workspace</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}
      {tab === "Program participants" && (
        <Panel title="Program participants">
          <table className="data-table">
            <thead>
              <tr>
                <th>Program</th>
                <th>Participants</th>
                <th>Owner</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {domain.programs.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>{p.participants.join(", ")}</td>
                  <td>{p.owner}</td>
                  <td>
                    <Button asChild variant="link" size="sm">
                      <Link to="/programs" search={{ id: p.id }}>
                        Manage
                      </Link>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}
      {tab === "Configuration" && (
        <Panel title="Application configuration">
          <dl className="detail-grid p-5">
            {[
              ["Environment", "Functional engineering reference"],
              ["Data policy", "Synthetic data only; no live customer records"],
              ["Persistence", "Browser-only; not shared across users or devices"],
              [
                "Authentication",
                "Synthetic internal identity; production authentication is not implemented",
              ],
              ["Partner isolation", "Service-layer demo projections; not production authorization"],
              ["Version", "1.0 · Phase 3"],
              ["AI entity repository", "Logically separated external-service mock"],
              ["Source catalogue", "30 intents, 10 topics; 100-question catalogue import deferred"],
            ].map(([k, v]) => (
              <div className="detail-field" key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      )}
    </>
  );
}
export function DeferredPage({
  title,
  phase,
  description,
}: {
  title: string;
  phase: number;
  description: string;
}) {
  return (
    <>
      <PageHeader title={title} description="Reserved for a later implementation phase." />
      <div className="border-y py-24 text-center">
        <Clock3 size={36} strokeWidth={1.4} className="mx-auto mb-5 text-primary" />
        <Badge tone="blue">Phase {phase} · Not implemented</Badge>
        <h2 className="mt-5 text-2xl font-semibold">{title}</h2>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-muted-foreground">
          {description}
        </p>
        <p className="mt-5 text-xs text-muted-foreground">
          Phase 1 discovery does not bypass future validation or graduation gates.
        </p>
        <Button variant="outline" asChild className="mt-6">
          <Link to="/discovery">Return to discovery</Link>
        </Button>
      </div>
    </>
  );
}
export function ArchivePage() {
  const { domain } = useStudio();
  const rows = [
    ...domain.submissions
      .filter((s) => s.status === "Archived")
      .map((s) => ({ id: s.id, name: s.question, type: "Submission" })),
    ...domain.demands
      .filter((d) => d.status === "Archived")
      .map((d) => ({ id: d.id, name: d.title, type: "Demand" })),
    ...domain.programs
      .filter((p) => p.status === "Archived")
      .map((p) => ({ id: p.id, name: p.name, type: "Program" })),
  ];
  return (
    <>
      <PageHeader
        title="Archive"
        description="Retained historical records. Original evidence is never deleted by consolidation."
      />
      <div className="mb-6">
        <GraduatedArchive />
      </div>
      <Panel title="Archived records" action={<Badge>{rows.length} records</Badge>}>
        {rows.length ? (
          <table className="data-table">
            <thead>
              <tr>
                <th>Record</th>
                <th>Type</th>
                <th>ID</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.name}</td>
                  <td>{r.type}</td>
                  <td>{r.id}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty
            title="No archived records"
            description="Archived submissions, demands and programs will appear here with their original history retained."
          />
        )}
      </Panel>
    </>
  );
}
