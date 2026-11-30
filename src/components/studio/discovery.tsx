import { useState } from "react";
import {
  Plus,
  Link2,
  Compass,
  MoreHorizontal,
  Info,
  AlertTriangle,
  RefreshCw,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useStudio } from "@/lib/studio/store";
import { id, stamp, connectors, type Kind, type Entity } from "@/lib/studio/model";
import { duplicates } from "@/lib/studio/services";
import { Badge, Empty, Field, Modal, PageHeader, SearchBox, Select, Tabs } from "./shared";
const kinds: Kind[] = ["Topics", "Intents", "Utterances", "Business Skills"];
export function DiscoveryPage({
  initialId = "",
  initialKind = "Intents",
  initialFilter = "All statuses",
}: {
  initialId?: string;
  initialKind?: string;
  initialFilter?: string;
}) {
  const { domain, setDomain, ai, operate } = useStudio();
  const [kind, setKind] = useState<Kind>(
    kinds.find((k) => k === initialKind) ??
      kinds.find((k) =>
        initialId.startsWith(
          { Topics: "TOP-", Intents: "INT-", Utterances: "UTT-", "Business Skills": "SKL-" }[k],
        ),
      ) ??
      "Intents",
  );
  const [filter, setFilter] = useState(initialFilter || "All statuses");
  const [query, setQuery] = useState("");
  const [create, setCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [operation, setOperation] = useState("");
  const [detailId, setDetailId] = useState(initialId);
  const [tab, setTab] = useState("Definition");
  const [error, setError] = useState("");
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  let entities: Entity[] = [],
    serviceError = "";
  try {
    entities = ai.search(kind, query);
  } catch (e) {
    serviceError = e instanceof Error ? e.message : "Service unavailable.";
  }
  const rows = entities.filter(
    (e) =>
      filter === "All statuses" ||
      (filter === "Unmapped" && !e.intentIds.length) ||
      (filter === "Mapped" && e.intentIds.length > 0) ||
      e.status === filter,
  );
  const get = (k: Kind) => {
    try {
      return ai.search(k);
    } catch {
      return [];
    }
  };
  const detail = get(kind).find((e) => e.id === detailId);
  const potential = duplicates(name, get(kind));
  function run(fn: () => void) {
    try {
      fn();
      setError("");
    } catch (e) {
      const text = e instanceof Error ? e.message : "Operation failed.";
      setError(text);
      toast.error(text);
    }
  }
  function createEntity(form: HTMLFormElement) {
    const values = new FormData(form);
    run(() => {
      operate((service) => {
        const e = service.create(kind, name, operation, description);
        const topicId = String(values.get("topic") ?? "");
        const intentId = String(values.get("intent") ?? "");
        if (kind === "Intents" && topicId) service.update(e.id, { topicId });
        if ((kind === "Utterances" || kind === "Business Skills") && intentId)
          service.update(e.id, { intentIds: [intentId] });
      });
      setCreate(false);
      toast.success(
        `${kind === "Business Skills" ? "Business Skill" : kind.slice(0, -1)} created in mock AI Studio`,
      );
    });
  }
  const filters =
    kind === "Utterances"
      ? [
          "All statuses",
          "Unmapped",
          "Mapped",
          "Draft",
          "Under Review",
          "Approved",
          "Published",
          "Archived",
        ]
      : kind === "Topics"
        ? ["All statuses", "Draft", "Active", "Deprecated", "Archived"]
        : [
            "All statuses",
            "Under Exploration",
            "Validated",
            "Under Development",
            "Under Evaluation",
            "Published",
            "Deprecated",
            "Archived",
          ];
  return (
    <>
      <PageHeader
        title="Discovery"
        description="Explore business objectives and connect demands to authoritative AI Studio entities."
      >
        <Button variant="outline" onClick={() => setDuplicateOpen(true)}>
          <Compass />
          Review duplicates
        </Button>
        <Button
          onClick={() => {
            setName("");
            setDescription("");
            setError("");
            setOperation(id("OP"));
            setCreate(true);
          }}
        >
          <Plus />
          Create {kind === "Business Skills" ? "business skill" : kind.slice(0, -1).toLowerCase()}
        </Button>
      </PageHeader>
      <div className="reference-banner">
        <Info size={16} className="shrink-0 text-primary" />
        <span>
          <strong>AI Studio is the authoritative repository.</strong> Entities shown here are served
          by the external-service mock adapter.
        </span>
        <Badge tone="blue">Mock AI Studio</Badge>
      </div>
      <Tabs
        tabs={kinds}
        value={kind}
        onChange={(k) => {
          setKind(kinds.find((x) => x === k) ?? "Intents");
          setFilter("All statuses");
          setQuery("");
        }}
      />
      <section className="panel">
        <div className="filterbar">
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder={`Search ${kind.toLowerCase()}…`}
          />
          <Select
            label="Entity status or mapping filter"
            value={filter}
            onChange={setFilter}
            options={filters}
          />
          <span className="ml-auto text-xs text-muted-foreground">
            {rows.length} {kind.toLowerCase()}
          </span>
        </div>
        {serviceError ? (
          <div className="p-6">
            <div className="inline-error flex items-center gap-3">
              <AlertTriangle size={20} />
              {serviceError}
            </div>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => {
                try {
                  ai.search(kind);
                  toast.success("Service is available");
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Service unavailable");
                }
              }}
            >
              <RefreshCw />
              Retry service
            </Button>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{kind === "Utterances" ? "Curated example" : "Entity definition"}</th>
                  <th>Lifecycle</th>
                  {kind === "Intents" && (
                    <>
                      <th>Topic</th>
                      <th>TallyPrime</th>
                      <th>QuickBooks Online</th>
                    </>
                  )}
                  {kind === "Utterances" && (
                    <>
                      <th>Mapping</th>
                      <th>Associated intent</th>
                    </>
                  )}
                  {kind === "Topics" && <th>Associated intents</th>}
                  {kind === "Business Skills" && <th>Associated intents</th>}
                  <th>Demand references</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.id}>
                    <td className="min-w-64">
                      <Button
                        className="table-link h-auto whitespace-normal"
                        variant="ghost"
                        onClick={() => {
                          setDetailId(e.id);
                          setTab("Definition");
                        }}
                      >
                        <span>
                          <span className="table-title block">{e.name}</span>
                          <span className="table-meta">{e.id}</span>
                        </span>
                      </Button>
                    </td>
                    <td>
                      <Badge>{e.status}</Badge>
                    </td>
                    {kind === "Intents" && (
                      <>
                        <td className="whitespace-nowrap text-muted-foreground">
                          {get("Topics").find((t) => t.id === e.topicId)?.name ?? "Unassigned"}
                        </td>
                        <td>
                          <Badge>{e.coverage["TallyPrime"] ?? "Not Started"}</Badge>
                        </td>
                        <td>
                          <Badge>{e.coverage["QuickBooks Online"] ?? "Not Started"}</Badge>
                        </td>
                      </>
                    )}
                    {kind === "Utterances" && (
                      <>
                        <td>
                          <Badge>{e.intentIds.length ? "Mapped" : "Unmapped"}</Badge>
                        </td>
                        <td className="max-w-56">
                          {get("Intents").find((i) => i.id === e.intentIds[0])?.name ?? "—"}
                        </td>
                      </>
                    )}
                    {kind === "Topics" && (
                      <td>{get("Intents").filter((i) => i.topicId === e.id).length} intents</td>
                    )}
                    {kind === "Business Skills" && <td>{e.intentIds.length} intents</td>}
                    <td>{domain.demands.filter((d) => d.entityIds.includes(e.id)).length}</td>
                    <td>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Open ${e.id}`}
                        onClick={() => {
                          setDetailId(e.id);
                          setTab("Definition");
                        }}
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
        )}
      </section>
      <Modal
        title={`Create ${kind === "Business Skills" ? "Business Skill" : kind.slice(0, -1)}`}
        description="Creation is performed through the mock AIStudioService. IDs are generated by that service."
        open={create}
        onClose={() => setCreate(false)}
      >
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            createEntity(e.currentTarget);
          }}
        >
          <Field label={kind === "Utterances" ? "Curated example *" : "Entity name *"}>
            <textarea
              className="studio-input"
              required
              rows={kind === "Utterances" ? 3 : 2}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="Definition">
            <textarea
              className="studio-input"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
          {kind === "Intents" && (
            <Field label="Topic (optional)">
              <select className="studio-input" name="topic">
                <option value="">No topic during exploration</option>
                {get("Topics").map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {(kind === "Utterances" || kind === "Business Skills") && (
            <Field label="Intent association (optional)">
              <select className="studio-input" name="intent">
                <option value="">Unmapped / unassociated</option>
                {get("Intents").map((e) => (
                  <option value={e.id} key={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {name && potential.length > 0 && (
            <div className="rounded-md border bg-warning-soft p-3">
              <p className="mb-2 text-xs font-semibold text-warning">
                Potential duplicates · deterministic mock matching
              </p>
              {potential.slice(0, 5).map((e) => (
                <div className="flex items-center justify-between gap-2 py-2 text-xs" key={e.id}>
                  <span>
                    {e.name}
                    <span className="ml-2 text-muted-foreground">{e.id}</span>
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setCreate(false);
                      setDetailId(e.id);
                    }}
                  >
                    Reuse
                    <ArrowRight />
                  </Button>
                </div>
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Initial lifecycle:{" "}
            {kind === "Topics" || kind === "Utterances" ? "Draft" : "Under Exploration"}. Demand
            Studio cannot publish AI entities.
          </p>
          {kind === "Utterances" && (
            <p className="text-xs text-muted-foreground">
              Curated examples must not contain confidential customer identifiers. Unmapped
              utterances cannot be published.
            </p>
          )}
          {error && <div className="inline-error">{error}</div>}
          <Button type="submit">
            <Plus />
            Create in mock AI Studio
          </Button>
        </form>
      </Modal>
      <Modal title={detail?.name ?? "AI entity"} open={!!detail} onClose={() => setDetailId("")}>
        {detail && (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-xs text-muted-foreground">{detail.id}</span>
              <Badge>{detail.status}</Badge>
              <Badge tone="blue">Mock AI Studio</Badge>
            </div>
            <Tabs
              tabs={[
                "Definition",
                "Associations",
                ...(kind === "Intents" ? ["Connector maturity"] : []),
                "Demand links",
              ]}
              value={tab}
              onChange={setTab}
            />
            {tab === "Definition" && (
              <>
                <p className="text-sm leading-7 text-muted-foreground">
                  {detail.description || "No definition provided."}
                </p>
                <dl className="detail-grid">
                  <div className="detail-field">
                    <dt>Authoritative ID</dt>
                    <dd>{detail.id}</dd>
                  </div>
                  <div className="detail-field">
                    <dt>Entity lifecycle</dt>
                    <dd>{detail.status}</dd>
                  </div>
                  <div className="detail-field">
                    <dt>Repository owner</dt>
                    <dd>Aurumi AI Studio (mock external service)</dd>
                  </div>
                  <div className="detail-field">
                    <dt>Publication authority</dt>
                    <dd>AI Studio only · unavailable in Demand Studio</dd>
                  </div>
                </dl>
                {kind === "Utterances" && (
                  <Badge>{detail.intentIds.length ? "Mapped" : "Unmapped"}</Badge>
                )}
              </>
            )}
            {tab === "Associations" && (
              <>
                {kind === "Topics" && (
                  <>
                    {get("Intents")
                      .filter((e) => e.topicId === detail.id)
                      .map((e) => (
                        <div className="history-item" key={e.id}>
                          {e.name}
                          <Badge>{e.status}</Badge>
                        </div>
                      ))}
                  </>
                )}
                {kind === "Intents" && (
                  <>
                    <Field label="Topic association">
                      <select
                        value={detail.topicId}
                        className="studio-input"
                        onChange={(e) =>
                          run(() => {
                            operate((s) => {
                              s.update(detail.id, { topicId: e.target.value });
                            });
                            toast.success("Exploratory topic association updated");
                          })
                        }
                      >
                        <option value="">No topic</option>
                        {get("Topics").map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <h3 className="mt-4 text-xs font-semibold">Associated utterances</h3>
                    {get("Utterances")
                      .filter((e) => e.intentIds.includes(detail.id))
                      .map((e) => (
                        <div className="history-item" key={e.id}>
                          {e.name}
                        </div>
                      ))}
                    <h3 className="mt-4 text-xs font-semibold">Reusable business skills</h3>
                    {get("Business Skills")
                      .filter((e) => e.intentIds.includes(detail.id))
                      .map((e) => (
                        <div className="history-item" key={e.id}>
                          {e.name}
                        </div>
                      ))}
                    <form
                      className="actions"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const sid = String(new FormData(e.currentTarget).get("skill"));
                        run(() => {
                          operate((s) => s.associate(detail.id, sid));
                          toast.success("Business Skill associated");
                        });
                      }}
                    >
                      <select name="skill" className="studio-input" required>
                        <option value="">Select Business Skill</option>
                        {get("Business Skills").map((e) => (
                          <option value={e.id} key={e.id}>
                            {e.name}
                          </option>
                        ))}
                      </select>
                      <Button type="submit">
                        <Link2 />
                        Associate skill
                      </Button>
                    </form>
                  </>
                )}
                {(kind === "Utterances" || kind === "Business Skills") && (
                  <>
                    <p className="text-xs text-muted-foreground">
                      {kind === "Utterances"
                        ? "Mapping is independent of lifecycle. An exploratory utterance may remain unmapped."
                        : "Business Skills support many-to-many Intent associations."}
                    </p>
                    {get("Intents").map((i) => (
                      <label className="history-item" key={i.id}>
                        <input
                          type="checkbox"
                          checked={detail.intentIds.includes(i.id)}
                          onChange={(e) =>
                            run(() => {
                              operate((service) => {
                                service.update(detail.id, {
                                  intentIds: e.target.checked
                                    ? [...detail.intentIds, i.id]
                                    : detail.intentIds.filter((x) => x !== i.id),
                                });
                              });
                              toast.success("Authoritative association updated");
                            })
                          }
                        />
                        <span className="flex-1">
                          {i.name}
                          <p className="mt-1 text-[10px] text-muted-foreground">{i.id}</p>
                        </span>
                        <Badge>{i.status}</Badge>
                      </label>
                    ))}
                  </>
                )}
              </>
            )}
            {tab === "Connector maturity" && (
              <>
                <p className="text-xs leading-6 text-muted-foreground">
                  Implementation maturity is scoped per connector. Starting QuickBooks exploration
                  does not change published Tally support or the entity lifecycle.
                </p>
                {connectors.map((c) => (
                  <div className="history-item items-center" key={c}>
                    <span className="flex-1">{c}</span>
                    <Badge>{detail.coverage[c] ?? "Not Started"}</Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={
                        detail.coverage[c] === "Published" ||
                        detail.coverage[c] === "Under Exploration"
                      }
                      onClick={() =>
                        run(() => {
                          operate((s) => s.explore(detail.id, c));
                          toast.success(`${c} implementation is under exploration`);
                        })
                      }
                    >
                      Explore
                    </Button>
                  </div>
                ))}
              </>
            )}
            {tab === "Demand links" && (
              <>
                <p className="text-xs text-muted-foreground">
                  Link existing requirements without duplicating this entity.
                </p>
                {domain.demands.map((d) => (
                  <label className="history-item" key={d.id}>
                    <input
                      type="checkbox"
                      checked={d.entityIds.includes(detail.id)}
                      onChange={(e) =>
                        run(() => {
                          ai.lifecycle(detail.id);
                          setDomain({
                            ...domain,
                            demands: domain.demands.map((x) =>
                              x.id === d.id
                                ? {
                                    ...x,
                                    entityIds: e.target.checked
                                      ? [...new Set([...x.entityIds, detail.id])]
                                      : x.entityIds.filter((i) => i !== detail.id),
                                    updated: stamp(),
                                    history: [
                                      ...x.history,
                                      `${e.target.checked ? "Linked" : "Unlinked"} authoritative entity ${detail.id}.`,
                                    ],
                                  }
                                : x,
                            ),
                          });
                        })
                      }
                    />
                    <span className="flex-1">
                      {d.title}
                      <p className="mt-1 text-[10px] text-muted-foreground">{d.id}</p>
                    </span>
                    <Badge>{d.status}</Badge>
                  </label>
                ))}
              </>
            )}
            {error && <div className="inline-error">{error}</div>}
          </>
        )}
      </Modal>
      <Modal
        title="Potential duplicate entities"
        open={duplicateOpen}
        onClose={() => setDuplicateOpen(false)}
      >
        <p className="text-xs text-muted-foreground">
          Deterministic matching suggests candidates; no entities are automatically merged or
          removed.
        </p>
        <SearchBox value={query} onChange={setQuery} placeholder="Enter an objective to compare…" />
        {(query ? duplicates(query, get(kind)) : []).map((e) => (
          <div className="history-item" key={e.id}>
            <div className="flex-1">
              {e.name}
              <p className="mt-1 text-xs text-muted-foreground">{e.id}</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setDuplicateOpen(false);
                setDetailId(e.id);
              }}
            >
              Review
            </Button>
          </div>
        ))}
      </Modal>
    </>
  );
}
