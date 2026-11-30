import { useState } from "react";
import { Plus, Database } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useStudio } from "@/lib/studio/store";
import { connectors } from "@/lib/studio/model";
import { fixtures, taskFixtures, fixtureVersion } from "@/lib/studio/fixtures";
import {
  environmentStatuses,
  environmentTypes,
  orgName,
  organizations,
  type TestEnvironment,
} from "@/lib/studio/lab";
import { Badge, Field, Modal, PageHeader, Panel, Select } from "./shared";
import { DataTable, Facts, errorText } from "./lab-ui";

const fixtureIds = [...Object.keys(fixtures), ...Object.keys(taskFixtures)];
export function TestEnvironmentsPage() {
  const { lab, domain, transact, identity } = useStudio();
  const [selected, setSelected] = useState("");
  const [create, setCreate] = useState(false);
  const detail = lab.environments.find((e) => e.id === selected);
  const internal = identity.kind === "internal";
  const update = (e: TestEnvironment, changes: Partial<TestEnvironment>) =>
    transact(({ lab }) => {
      Object.assign(
        lab.environments.find((x) => x.id === e.id)!,
        changes,
      );
    });
  return (
    <>
      <PageHeader
        title="Test Environments"
        description="Approved, controlled synthetic environments used for experimentation. All connections are mock."
      >
        <Button onClick={() => setCreate(true)} disabled={!internal}>
          <Plus />
          Register environment
        </Button>
      </PageHeader>
      <Panel
        title="Registered environments"
        description="Each environment references one stored fixture; experiments never copy its dataset."
      >
        <DataTable
          columns={[
            "Environment",
            "Connector",
            "Type",
            "Fixture",
            "Reference date",
            "Programs",
            "Status",
          ]}
          rows={lab.environments.map((e) => [
            <button key="n" className="table-link" onClick={() => setSelected(e.id)}>
              <div className="table-title">{e.id}</div>
              <div className="table-meta">{e.name}</div>
            </button>,
            e.connectors.join(", "),
            e.type,
            `${e.fixtureId} v${e.fixtureVersion}`,
            e.referenceDate,
            e.programIds.join(", "),
            <Badge key="s">{e.status}</Badge>,
          ])}
        />
      </Panel>
      <Modal
        title={detail ? `${detail.id} · ${detail.name}` : ""}
        open={!!detail}
        onClose={() => setSelected("")}
      >
        {detail && (
          <div className="grid gap-5">
            <p className="text-sm text-muted-foreground">{detail.description}</p>
            <Facts
              items={[
                ["Connectors", detail.connectors.join(", ")],
                ["Environment type", detail.type],
                ["Business profile", detail.businessProfile],
                ["Industry", detail.industry],
                ["Region", detail.region],
                ["Currency", detail.currency || "Not applicable"],
                ["Fixture", `${detail.fixtureId} · version ${detail.fixtureVersion}`],
                ["Reference date", detail.referenceDate],
                [
                  "Assigned programs",
                  detail.programIds
                    .map((p) => domain.programs.find((x) => x.id === p)?.name ?? p)
                    .join(", "),
                ],
                [
                  "Authorized participants",
                  detail.authorizedOrgIds.map(orgName).join(", ") + " · Aurumi personnel",
                ],
                [
                  "Experiments using this environment",
                  String(lab.experiments.filter((x) => x.environmentId === detail.id).length),
                ],
                ["Fixture contents", <FixtureSummary key="f" fixtureId={detail.fixtureId} />],
              ]}
            />
            <div>
              <div className="mb-2 text-[11px] font-semibold">Known limitations</div>
              <ul className="list-disc pl-5 text-xs leading-6 text-muted-foreground">
                {detail.limitations.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </div>
            {internal && (
              <Field label="Environment status">
                <Select
                  label="Environment status"
                  value={detail.status}
                  options={environmentStatuses}
                  onChange={(status) => {
                    update(detail, { status });
                    toast.success(`${detail.id} is now ${status}`);
                  }}
                />
              </Field>
            )}
            <p className="text-xs text-muted-foreground">
              Only Available environments authorized for the program and participant can run
              experiments.
            </p>
          </div>
        )}
      </Modal>
      <RegisterEnvironment open={create} onClose={() => setCreate(false)} />
    </>
  );
}
function FixtureSummary({ fixtureId }: { fixtureId: string }) {
  const fx = fixtures[fixtureId];
  if (!fx) return <span>Simulated task workspace (no accounting records)</span>;
  return (
    <span>
      {fx.customers.length} customers · {fx.suppliers.length} suppliers · {fx.invoices.length} sales
      invoices · {fx.payments.length} customer payments · {fx.bills.length} supplier bills ·{" "}
      {fx.revenue.length + fx.expenses.length} revenue and expense lines ·{" "}
      {fx.hasInventory ? "inventory movements" : "no inventory"}
    </span>
  );
}
function RegisterEnvironment({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { transact, domain } = useStudio();
  const blank = {
    id: "",
    name: "",
    description: "",
    connector: "TallyPrime",
    profile: "Wholesale and distribution",
    industry: "Wholesale & Distribution",
    region: "India",
    currency: "INR",
    type: "Synthetic Fixture",
    fixtureId: "FX-TALLY-IN-01",
    status: "Available",
    programId: "PRG-001",
    orgs: ["ORG-NSA"],
  };
  const [f, setF] = useState(blank);
  const [error, setError] = useState("");
  const set = (k: keyof typeof blank, v: string) => setF({ ...f, [k]: v });
  function save() {
    try {
      transact(({ lab }) => {
        const idValue = f.id.trim().toUpperCase();
        if (!idValue || !f.name.trim()) throw new Error("Environment ID and name are required.");
        if (lab.environments.some((e) => e.id === idValue))
          throw new Error("An environment with this ID already exists.");
        lab.environments.push({
          id: idValue,
          name: f.name.trim(),
          description: f.description,
          connectors: [f.connector],
          businessProfile: f.profile,
          industry: f.industry,
          region: f.region,
          currency: f.currency,
          type: f.type,
          fixtureId: f.fixtureId,
          fixtureVersion: fixtureVersion(f.fixtureId),
          referenceDate:
            fixtures[f.fixtureId]?.referenceDate ?? taskFixtures[f.fixtureId]?.referenceDate ?? "",
          status: f.status,
          programIds: [f.programId],
          authorizedOrgIds: f.orgs,
          limitations: [
            "Mock connection; no live system is reached.",
            "Shares the referenced synthetic fixture.",
          ],
        });
      });
      toast.success("Test environment registered");
      setF(blank);
      setError("");
      onClose();
    } catch (e) {
      setError(errorText(e));
    }
  }
  return (
    <Modal title="Register test environment" open={open} onClose={onClose}>
      <div className="form-grid">
        <Field label="Environment ID">
          <input
            className="studio-input"
            value={f.id}
            onChange={(e) => set("id", e.target.value)}
            placeholder="TALLY-IN-03"
          />
        </Field>
        <Field label="Name">
          <input
            className="studio-input"
            value={f.name}
            onChange={(e) => set("name", e.target.value)}
          />
        </Field>
        <Field label="Description" full>
          <input
            className="studio-input"
            value={f.description}
            onChange={(e) => set("description", e.target.value)}
          />
        </Field>
        <Field label="Connector or application">
          <Select
            label="Connector"
            value={f.connector}
            options={[...connectors, "Aurumi Tasks (simulated)"]}
            onChange={(v) => set("connector", v)}
          />
        </Field>
        <Field label="Environment type">
          <Select
            label="Environment type"
            value={f.type}
            options={environmentTypes}
            onChange={(v) => set("type", v)}
          />
        </Field>
        <Field label="Fixture (shared dataset)">
          <Select
            label="Fixture"
            value={f.fixtureId}
            options={fixtureIds}
            onChange={(v) => set("fixtureId", v)}
          />
        </Field>
        <Field label="Status">
          <Select
            label="Status"
            value={f.status}
            options={environmentStatuses}
            onChange={(v) => set("status", v)}
          />
        </Field>
        <Field label="Business profile">
          <input
            className="studio-input"
            value={f.profile}
            onChange={(e) => set("profile", e.target.value)}
          />
        </Field>
        <Field label="Industry">
          <input
            className="studio-input"
            value={f.industry}
            onChange={(e) => set("industry", e.target.value)}
          />
        </Field>
        <Field label="Region">
          <input
            className="studio-input"
            value={f.region}
            onChange={(e) => set("region", e.target.value)}
          />
        </Field>
        <Field label="Currency">
          <input
            className="studio-input"
            value={f.currency}
            onChange={(e) => set("currency", e.target.value)}
          />
        </Field>
        <Field label="Assigned program">
          <Select
            label="Assigned program"
            value={f.programId}
            options={domain.programs.map((p) => p.id)}
            onChange={(v) => set("programId", v)}
          />
        </Field>
        <Field label="Authorized partner organizations">
          <div className="flex flex-wrap gap-3 pt-1 text-xs">
            {organizations
              .filter((o) => o.id !== "ORG-AURUMI")
              .map((o) => (
                <label key={o.id} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={f.orgs.includes(o.id)}
                    onChange={(e) =>
                      setF({
                        ...f,
                        orgs: e.target.checked
                          ? [...f.orgs, o.id]
                          : f.orgs.filter((x) => x !== o.id),
                      })
                    }
                  />
                  {o.name}
                </label>
              ))}
          </div>
        </Field>
      </div>
      {error && <div className="inline-error">{error}</div>}
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={save}>
          <Database />
          Register
        </Button>
      </div>
    </Modal>
  );
}
