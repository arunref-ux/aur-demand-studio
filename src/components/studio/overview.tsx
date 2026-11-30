import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  Inbox,
  ListFilter,
  Layers3,
  MessageSquare,
  Compass,
  FolderKanban,
  ArrowUpRight,
  Plus,
  ArrowRight,
  Info,
  AlertCircle,
  Clock3,
  Wallet,
  ChevronRight,
  RefreshCw,
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { Button } from "@/components/ui/button";
import { useStudio } from "@/lib/studio/store";
import { metrics, connectors } from "@/lib/studio/model";
import { Badge, PageHeader, Panel } from "./shared";
import { SubmissionForm } from "./submissions";
import { labMetrics } from "@/lib/studio/lab";
import { DataTable } from "./lab-ui";
import { phase3Metrics } from "@/lib/studio/graduation";
export function Overview() {
  const { domain, ai, lab, phase3, evaluation } = useStudio();
  const m = metrics(domain, ai);
  const p2 = labMetrics(domain, lab);
  const p3 = phase3Metrics(domain, lab, phase3, evaluation, ai);
  const [create, setCreate] = useState(false);
  const cards = [
    {
      label: "New submissions",
      value: m.new,
      foot: "Ready for initial review",
      icon: Inbox,
      to: "/inbox",
      filter: "New",
    },
    {
      label: "Awaiting triage",
      value: m.triage,
      foot: "New and under review",
      icon: ListFilter,
      to: "/inbox",
      filter: "Awaiting triage",
    },
    {
      label: "Consolidated demands",
      value: m.demands,
      foot: "Distinct business requirements",
      icon: Layers3,
      to: "/demands",
      filter: "",
    },
    {
      label: "Unmapped utterances",
      value: m.unmapped,
      foot: m.serviceError ? "Mock AI Studio unavailable" : "Pending intent association",
      icon: MessageSquare,
      to: "/discovery",
      filter: "Unmapped",
    },
    {
      label: "Intents in exploration",
      value: m.intents,
      foot: m.serviceError ? "Mock AI Studio unavailable" : "Discovery in progress",
      icon: Compass,
      to: "/discovery",
      filter: "Under Exploration",
    },
    {
      label: "Active programs",
      value: m.programs,
      foot: "Collaborative initiatives",
      icon: FolderKanban,
      to: "/programs",
      filter: "Active",
    },
  ] as const;
  const distribution = [...new Set(domain.submissions.map((s) => s.source))].map((name, i) => ({
    name,
    value: domain.submissions.filter((s) => s.source === name).length,
    color: `var(--chart-${(i % 5) + 1})`,
  }));
  const recent = [...domain.demands].sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 4);
  const high = domain.demands.filter(
    (d) => d.priority === "High" && !["Archived", "Rejected", "Deferred"].includes(d.status),
  );
  const active = domain.programs.filter((p) => p.status === "Active");
  return (
    <>
      <PageHeader
        title="Overview"
        description="A clear view of demand, discovery, and the work that matters next."
      >
        <Button variant="outline" asChild>
          <Link to="/inbox">
            <Inbox />
            View demand inbox
          </Link>
        </Button>
        <Button onClick={() => setCreate(true)}>
          <Plus />
          New submission
        </Button>
      </PageHeader>
      <div className="reference-banner">
        <Info size={16} className="shrink-0 text-primary" />
        <span>
          <strong>Phase 3 · Evaluation and Engineering Graduation.</strong> This workspace uses
          synthetic data and mock service integrations.
        </span>
        <Badge tone="blue">Reference environment</Badge>
      </div>
      <div className="metric-grid">
        {cards.map((c) => (
          <Link
            key={c.label}
            to={c.to}
            search={
              c.to === "/inbox"
                ? { status: c.filter }
                : c.to === "/discovery"
                  ? { filter: c.filter, kind: c.filter === "Unmapped" ? "Utterances" : "Intents" }
                  : c.to === "/programs"
                    ? { status: c.filter }
                    : {}
            }
            className="metric-card"
          >
            <div className="metric-top">
              <div className="metric-icon">
                <c.icon size={16} />
              </div>
              <ArrowUpRight size={13} className="text-muted-foreground" />
            </div>
            <div className={c.value === null ? "metric-value text-sm" : "metric-value"}>
              {c.value ?? "Unavailable"}
            </div>
            <div className="metric-label">{c.label}</div>
            <div className="metric-foot">{c.foot}</div>
          </Link>
        ))}
      </div>
      {m.serviceError && (
        <div role="alert" className="inline-error mb-6">
          {m.serviceError}
        </div>
      )}
      <Panel
        title="Experimentation and validation"
        description="Derived from experiments, partner contributions and validation records"
        className="mb-6"
      >
        <div className="metric-grid p-5" style={{ marginBottom: 0 }}>
          {(
            [
              ["Experiments conducted", `${p2.experiments} (${p2.runs} runs)`, "/experimentation"],
              ["Awaiting review", p2.awaitingReview, "/validations"],
              ["Partner contributions", p2.partnerContributions, "/inbox"],
              ["Assigned validation cases", p2.assignedCases, "/validations"],
              ["Changes requested", p2.changesRequested, "/validations"],
              ["Validated contexts", p2.validated, "/validations"],
            ] as const
          ).map(([label, value, to]) => (
            <Link key={label} to={to} className="metric-card">
              <div className="metric-value">{value}</div>
              <div className="metric-label">{label}</div>
            </Link>
          ))}
        </div>
        <div className="grid gap-5 px-5 pb-5 lg:grid-cols-2">
          <DataTable
            columns={["Program", "Validated contexts"]}
            rows={p2.programs.map((p) => [p.name, `${p.validated} of ${p.total}`])}
          />
          <DataTable
            columns={["Connector", "Validation coverage"]}
            rows={p2.connectors.map((c) => [c.name, `${c.validated} of ${c.total} contexts`])}
          />
        </div>
      </Panel>
      <Panel
        title="Evaluation and engineering graduation"
        description="Mock Evaluation metrics and connector-specific engineering progress"
        className="mb-6"
      >
        {p3.error && (
          <div role="alert" className="inline-error">
            {p3.error}
          </div>
        )}
        <div className="metric-grid p-5">
          {(
            [
              ["Graduation-ready contexts", p3.ready, "/graduation"],
              ["Draft Golden Cases", p3.draft, "/evaluation"],
              ["Approved Golden Cases", p3.approved, "/evaluation"],
              ["Outstanding handoffs", p3.outstanding, "/graduation"],
              ["Graduated contexts", p3.graduated, "/archive"],
              ["Returned requirements", p3.returned, "/graduation"],
              ["Released capabilities · simulated", p3.released, "/graduation"],
            ] as const
          ).map(([label, value, to]) => (
            <Link key={label} to={to} className="metric-card">
              <div className="metric-value">{value ?? "Unavailable"}</div>
              <div className="metric-label">{label}</div>
            </Link>
          ))}
        </div>
      </Panel>
      <div className="charts-grid">
        <Panel
          title="Demand by source"
          description="Original submissions across intake channels"
          action={<Badge>{domain.submissions.length} submissions</Badge>}
        >
          <div className="source-chart">
            <div className="donut-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={distribution}
                    dataKey="value"
                    innerRadius="72%"
                    outerRadius="94%"
                    paddingAngle={3}
                    stroke="none"
                    startAngle={90}
                    endAngle={-270}
                    isAnimationActive={false}
                  >
                    {distribution.map((d) => (
                      <Cell key={d.name} fill={d.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-center">
                <strong>{domain.submissions.length}</strong>
                <span>Total submissions</span>
              </div>
            </div>
            <div className="source-legend">
              {distribution.map((d, i) => (
                <div className="legend-row" key={d.name}>
                  <span className={`dot dot-${i % 6}`} />
                  <span>
                    {d.name
                      .replace(" question", "")
                      .replace(" submission", "")
                      .replace(" team", "")}
                  </span>
                  <strong>{d.value}</strong>
                </div>
              ))}
            </div>
          </div>
        </Panel>
        <Panel
          title="Demand by connector"
          description="Connector references across consolidated demands"
          action={
            <Link to="/demands" className="text-[10px] text-muted-foreground">
              All demands <ChevronRight size={11} className="inline" />
            </Link>
          }
        >
          <div className="connector-chart">
            {connectors.map((c) => {
              const n = domain.demands.filter((d) => d.connectors.includes(c)).length;
              return (
                <div className="connector-row" key={c}>
                  <span className="flex items-center gap-2">
                    <span
                      className={`dot ${c === "QuickBooks Online" ? "dot-1" : c === "Xero" ? "dot-4" : ""}`}
                    />
                    {c}
                  </span>
                  <div className="connector-bar">
                    <div
                      className="connector-fill"
                      style={{ width: `${(n / Math.max(1, domain.demands.length)) * 100}%` }}
                    />
                  </div>
                  <strong className="text-right font-medium">{n}</strong>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
      <div className="lower-grid">
        <Panel
          title="Recently updated demands"
          description="Latest movement across your discovery pipeline"
          action={
            <Button variant="link" size="sm" asChild>
              <Link to="/demands">
                View all
                <ArrowRight />
              </Link>
            </Button>
          }
        >
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Demand</th>
                  <th>Status</th>
                  <th>Priority</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <Link to="/demands" search={{ id: d.id }}>
                        <div className="table-title">{d.title}</div>
                        <div className="table-meta">
                          {d.id} <span className="mx-1">·</span> Financial Intelligence
                        </div>
                      </Link>
                    </td>
                    <td>
                      <Badge>{d.status}</Badge>
                    </td>
                    <td>
                      <span
                        className={`flex items-center gap-1.5 ${d.priority === "High" ? "text-warning" : "text-muted-foreground"}`}
                      >
                        <span className={`dot ${d.priority === "High" ? "dot-2" : "dot-4"}`} />
                        {d.priority}
                      </span>
                    </td>
                    <td className="whitespace-nowrap text-muted-foreground">
                      {d.updated.slice(5, 10).replace("-", "/")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel
          title="Needs attention"
          description="Priority items to move discovery forward"
          action={
            <Badge tone="amber">
              {m.unmapped === null
                ? `${high.length} demand items`
                : `${high.length + (m.unmapped ? 1 : 0)} items`}
            </Badge>
          }
        >
          <Link
            to="/discovery"
            search={{ kind: "Utterances", filter: "Unmapped" }}
            className="attention-item"
          >
            <div className="attention-icon">
              <MessageSquare size={14} />
            </div>
            <div className="attention-text">
              <h3>
                {m.unmapped === null
                  ? "Unmapped utterances unavailable"
                  : `${m.unmapped} utterances are still unmapped`}
              </h3>
              <p>
                {m.unmapped === null
                  ? "Mock AI Studio unavailable."
                  : "Review and associate with existing intents."}
              </p>
            </div>
            <ChevronRight size={13} className="mt-1 text-muted-foreground" />
          </Link>
          {high.slice(0, 2).map((d) => (
            <Link to="/demands" search={{ id: d.id }} key={d.id} className="attention-item">
              <div className="attention-icon">
                <AlertCircle size={14} />
              </div>
              <div className="attention-text">
                <h3>{d.title}</h3>
                <p>
                  {d.id} <span className="mx-1">·</span> High priority{" "}
                  <span className="mx-1">·</span> {d.status}
                </p>
              </div>
              <ChevronRight size={13} className="mt-1 text-muted-foreground" />
            </Link>
          ))}
        </Panel>
      </div>
      <Panel
        title="Active demand programs"
        description="Business intelligence initiatives in motion"
        action={
          <Button variant="link" size="sm" asChild>
            <Link to="/programs">
              View programs
              <ArrowRight />
            </Link>
          </Button>
        }
      >
        {active.map((p) => (
          <div className="program-strip" key={p.id}>
            <div className="program-logo">
              <Wallet size={22} strokeWidth={1.5} />
            </div>
            <div className="program-info">
              <div className="flex items-center gap-3">
                <h3>{p.name}</h3>
                <Badge>{p.status}</Badge>
              </div>
              <p>
                {p.connectors.join(" & ")} <span className="mx-2">·</span> {p.owner}
              </p>
            </div>
            <div className="program-stat">
              <strong>{domain.submissions.filter((s) => s.programId === p.id).length}</strong>
              <p>Submissions</p>
            </div>
            <div className="program-stat">
              <strong>{domain.demands.filter((d) => d.programIds.includes(p.id)).length}</strong>
              <p>Demands</p>
            </div>
            <div className="program-stat">
              <strong>{p.participants.length}</strong>
              <p>Participants</p>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to="/programs" search={{ id: p.id }}>
                Open program
                <ArrowRight />
              </Link>
            </Button>
          </div>
        ))}
      </Panel>
      <SubmissionForm open={create} onClose={() => setCreate(false)} />
    </>
  );
}
