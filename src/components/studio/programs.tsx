import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Plus, FolderKanban, ArrowRight, Users, Link2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useStudio } from "@/lib/studio/store";
import { connectors, people, id, stamp, type Program } from "@/lib/studio/model";
import { Badge, Empty, Field, History, Modal, PageHeader, SearchBox, Select, Tabs } from "./shared";
export function ProgramsPage({
  initialId = "",
  initialStatus = "All statuses",
}: {
  initialId?: string;
  initialStatus?: string;
}) {
  const { domain, setDomain, ai } = useStudio();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState(initialStatus || "All statuses");
  const [detailId, setDetailId] = useState(initialId);
  const [create, setCreate] = useState(false);
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState("Overview");
  const [error, setError] = useState("");
  const rows = domain.programs.filter(
    (p) =>
      p.name.toLowerCase().includes(query.toLowerCase()) &&
      (status === "All statuses" || p.status === status),
  );
  const detail = domain.programs.find((p) => p.id === detailId);
  const counts = (p: Program) => ({
    submissions: domain.submissions.filter((s) => s.programId === p.id).length,
    demands: domain.demands.filter((d) => d.programIds.includes(p.id)).length,
  });
  function update(p: Program, changes: Partial<Program>) {
    setDomain({
      ...domain,
      programs: domain.programs.map((x) =>
        x.id === p.id
          ? {
              ...x,
              ...changes,
              updated: stamp(),
              history: [
                ...x.history,
                `${stamp().slice(0, 16)} · ${Object.keys(changes).join(", ")} updated.`,
              ],
            }
          : x,
      ),
    });
  }
  function getEntities() {
    try {
      return [...ai.search("Topics"), ...ai.search("Intents")];
    } catch {
      return [];
    }
  }
  return (
    <>
      <PageHeader
        title="Demand Programs"
        description="Organize collaborative intelligence discovery across industries and applications."
      >
        <Button
          onClick={() => {
            setEditing(false);
            setCreate(true);
          }}
        >
          <Plus />
          Create program
        </Button>
      </PageHeader>
      <div className="filterbar mb-5 rounded-md border bg-card">
        <SearchBox value={query} onChange={setQuery} placeholder="Search programs…" />
        <Select
          label="Program status filter"
          value={status}
          onChange={setStatus}
          options={["All statuses", "Draft", "Active", "Paused", "Completed", "Archived"]}
        />
        <span className="ml-auto text-xs text-muted-foreground">{rows.length} programs</span>
      </div>
      <div className="program-grid">
        {rows.map((p) => (
          <article className="panel program-card" key={p.id}>
            <div className="flex items-center justify-between">
              <div className="program-logo">
                <FolderKanban size={21} />
              </div>
              <Badge>{p.status}</Badge>
            </div>
            <h2>{p.name}</h2>
            <p>{p.description}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {p.connectors.map((c) => (
                <Badge key={c}>{c}</Badge>
              ))}
              <Badge>{p.industry}</Badge>
            </div>
            <div className="mt-5 flex items-center gap-4 text-[11px] text-muted-foreground">
              <span>{counts(p).submissions} submissions</span>
              <span>{counts(p).demands} demands</span>
              <span className="flex items-center gap-1">
                <Users size={12} />
                {p.participants.length}
              </span>
            </div>
            <div className="program-card-footer">
              <span className="flex items-center gap-2 text-xs">
                <span className="avatar">
                  {p.owner
                    .split(" ")
                    .map((s) => s[0])
                    .join("")}
                </span>
                {p.owner}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setDetailId(p.id);
                  setTab("Overview");
                }}
              >
                Open program
                <ArrowRight />
              </Button>
            </div>
          </article>
        ))}
      </div>
      {!rows.length && <Empty />}
      <Modal
        title={detail?.name ?? "Demand program"}
        open={!!detail}
        onClose={() => setDetailId("")}
      >
        {detail && (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <Badge>{detail.status}</Badge>
              <span className="text-xs text-muted-foreground">
                {detail.id} · {detail.industry}
              </span>
              <Button
                size="sm"
                variant="outline"
                className="ml-auto"
                onClick={() => {
                  setEditing(true);
                  setCreate(true);
                }}
              >
                <Pencil />
                Edit program
              </Button>
            </div>
            <Tabs
              tabs={[
                "Overview",
                "Submissions",
                "Consolidated Demands",
                "Topics and Intents",
                "Connector Coverage",
                "Participants",
                "Activity History",
              ]}
              value={tab}
              onChange={setTab}
            />
            {tab === "Overview" && (
              <>
                <p className="text-sm leading-7 text-muted-foreground">{detail.description}</p>
                <dl className="detail-grid">
                  {[
                    ["Business objective", detail.objective],
                    ["Program owner", detail.owner],
                    ["Created", detail.created],
                    ["Updated", detail.updated.slice(0, 10)],
                  ].map(([k, v]) => (
                    <div className="detail-field" key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
                <Field label="Program status">
                  <Select
                    label="Program lifecycle"
                    value={detail.status}
                    onChange={(status) => update(detail, { status })}
                    options={["Draft", "Active", "Paused", "Completed", "Archived"]}
                  />
                </Field>
                <p className="text-xs text-muted-foreground">
                  Managed as a synthetic internal user. Production authorization is not implemented.
                </p>
              </>
            )}
            {tab === "Submissions" &&
              domain.submissions
                .filter((s) => s.programId === detail.id)
                .map((s) => (
                  <div className="history-item" key={s.id}>
                    <div>
                      {s.question}
                      <p className="mt-1 text-xs text-muted-foreground">
                        {s.id} · {s.source}
                      </p>
                    </div>
                    <Badge>{s.status}</Badge>
                  </div>
                ))}
            {tab === "Consolidated Demands" && (
              <>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const did = String(new FormData(e.currentTarget).get("demand"));
                    setDomain({
                      ...domain,
                      demands: domain.demands.map((d) =>
                        d.id === did
                          ? {
                              ...d,
                              programIds: [...new Set([...d.programIds, detail.id])],
                              updated: stamp(),
                              history: [...d.history, `Associated program ${detail.id}.`],
                            }
                          : d,
                      ),
                    });
                    toast.success("Demand linked to program");
                  }}
                  className="actions"
                >
                  <select className="studio-input" name="demand">
                    <option value="">Select demand</option>
                    {domain.demands.map((d) => (
                      <option value={d.id} key={d.id}>
                        {d.title}
                      </option>
                    ))}
                  </select>
                  <Button type="submit" size="sm">
                    <Link2 />
                    Link demand
                  </Button>
                </form>
                {domain.demands
                  .filter((d) => d.programIds.includes(detail.id))
                  .map((d) => (
                    <div className="history-item" key={d.id}>
                      <Link to="/demands" search={{ id: d.id }} className="flex-1">
                        {d.title}
                        <p className="mt-1 text-xs text-muted-foreground">{d.id}</p>
                      </Link>
                      <Badge>{d.status}</Badge>
                    </div>
                  ))}
              </>
            )}
            {tab === "Topics and Intents" && (
              <>
                <p className="text-xs text-muted-foreground">
                  Programs reference shared, authoritative entities. Associations do not create
                  duplicate entities.
                </p>
                {detail.entityIds.map((eid) => (
                  <div className="history-item" key={eid}>
                    <div className="flex-1">
                      {getEntities().find((e) => e.id === eid)?.name ?? eid}
                      <p className="mt-1 text-xs text-muted-foreground">{eid}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        update(detail, { entityIds: detail.entityIds.filter((i) => i !== eid) })
                      }
                    >
                      Unlink
                    </Button>
                  </div>
                ))}
                <form
                  className="grid gap-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const eid = String(new FormData(e.currentTarget).get("entity"));
                    try {
                      ai.lifecycle(eid);
                      update(detail, { entityIds: [...new Set([...detail.entityIds, eid])] });
                      setError("");
                      toast.success("Shared AI entity reference linked");
                    } catch (e) {
                      setError(e instanceof Error ? e.message : "Link failed");
                    }
                  }}
                >
                  <select name="entity" required className="studio-input">
                    <option value="">Select topic or intent</option>
                    {getEntities()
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
                    Associate existing entity
                  </Button>
                </form>
              </>
            )}
            {tab === "Connector Coverage" && (
              <>
                <p className="text-xs text-muted-foreground">
                  Program application and connector references are independent of AI entity
                  implementation maturity.
                </p>
                {[...connectors, "Aurumi CRM", "Aurumi Workforce", "Aurumi Community"].map((c) => (
                  <label className="history-item" key={c}>
                    <input
                      type="checkbox"
                      checked={detail.connectors.includes(c)}
                      onChange={(e) =>
                        update(detail, {
                          connectors: e.target.checked
                            ? [...detail.connectors, c]
                            : detail.connectors.filter((x) => x !== c),
                        })
                      }
                    />
                    {c}
                  </label>
                ))}
              </>
            )}
            {tab === "Participants" && (
              <>
                {detail.participants.map((person) => (
                  <div className="history-item" key={person}>
                    <span className="avatar">
                      {person
                        .split(" ")
                        .map((s) => s[0])
                        .join("")}
                    </span>
                    <span className="flex-1">
                      {person}
                      <p className="mt-1 text-xs text-muted-foreground">
                        Synthetic internal participant
                      </p>
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        update(detail, {
                          participants: detail.participants.filter((p) => p !== person),
                        })
                      }
                    >
                      Remove
                    </Button>
                  </div>
                ))}
                <form
                  className="actions"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const person = String(new FormData(e.currentTarget).get("person"));
                    update(detail, {
                      participants: [...new Set([...detail.participants, person])],
                    });
                  }}
                >
                  <select className="studio-input" name="person">
                    {people
                      .filter((p) => !detail.participants.includes(p))
                      .map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                  </select>
                  <Button type="submit">
                    <Plus />
                    Add participant
                  </Button>
                </form>
              </>
            )}
            {tab === "Activity History" && <History items={detail.history} />}
          </>
        )}
      </Modal>
      <Modal
        title={editing ? "Edit demand program" : "Create demand program"}
        open={create}
        onClose={() => setCreate(false)}
      >
        <form
          className="grid gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const values = {
              name: String(form.get("name")),
              description: String(form.get("description")),
              objective: String(form.get("objective")),
              industry: String(form.get("industry")),
              owner: String(form.get("owner")),
            };
            if (editing && detail) update(detail, values);
            else {
              const p: Program = {
                ...values,
                id: id("PRG"),
                connectors: [],
                participants: [values.owner],
                status: "Draft",
                created: stamp(),
                updated: stamp(),
                entityIds: [],
                history: ["Draft program created by synthetic internal user."],
              };
              setDomain({ ...domain, programs: [...domain.programs, p] });
            }
            setCreate(false);
            toast.success(editing ? "Program updated" : "Draft program created");
          }}
        >
          <div className="form-grid">
            <Field label="Program name *" full>
              <input
                required
                name="name"
                className="studio-input"
                defaultValue={editing ? detail?.name : ""}
              />
            </Field>
            <Field label="Description" full>
              <textarea
                name="description"
                className="studio-input"
                rows={3}
                defaultValue={editing ? detail?.description : ""}
              />
            </Field>
            <Field label="Business objective" full>
              <textarea
                name="objective"
                className="studio-input"
                rows={2}
                defaultValue={editing ? detail?.objective : ""}
              />
            </Field>
            <Field label="Industry / business domain">
              <input
                required
                name="industry"
                className="studio-input"
                defaultValue={editing ? detail?.industry : ""}
              />
            </Field>
            <Field label="Owner">
              <select
                name="owner"
                className="studio-input"
                defaultValue={editing ? detail?.owner : people[0]}
              >
                {people.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </Field>
          </div>
          <Button type="submit">
            <CheckIcon />
            {editing ? "Save changes" : "Create draft program"}
          </Button>
        </form>
      </Modal>
    </>
  );
}
function CheckIcon() {
  return <Plus size={16} />;
}
