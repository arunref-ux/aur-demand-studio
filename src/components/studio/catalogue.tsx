import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useStudio } from "@/lib/studio/store";
import { methods, type CatalogueItem } from "@/lib/studio/lab";
import { Badge, Field, Modal, PageHeader, Panel, Select } from "./shared";
import { DataTable, errorText } from "./lab-ui";

export function CataloguePage() {
  const { lab, domain, transact, identity } = useStudio();
  const [create, setCreate] = useState(false);
  const [error, setError] = useState("");
  const setStatus = (item: CatalogueItem, status: CatalogueItem["status"]) => {
    try {
      if (identity.kind !== "internal")
        throw new Error("Only Aurumi personnel curate the catalogue.");
      transact(({ lab }) => {
        const c = lab.catalogue.find((x) => x.id === item.id)!;
        c.status = status;
        c.history.push(
          status === "Published"
            ? `Published to ${c.programId} partner catalogue by ${identity.name} (not production Aura).`
            : `Withdrawn by ${identity.name}.`,
        );
      });
      toast.success(
        status === "Published"
          ? "Published to partner catalogue"
          : "Withdrawn from partner catalogue",
      );
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <>
      <PageHeader
        title="Question Catalogue"
        description="Curate questions explicitly shared with program participants."
      >
        <Button onClick={() => setCreate(true)}>
          <Plus />
          New catalogue item
        </Button>
      </PageHeader>
      <div className="reference-banner">
        <span>
          Publishing to the partner catalogue is <strong>not</strong> publication to production
          Aura. Shortlisted Intents are never exposed automatically.
        </span>
      </div>
      {error && <div className="inline-error mb-4">{error}</div>}
      <Panel
        title="Curated items"
        description={`${lab.catalogue.filter((c) => c.status === "Published").length} published · ${lab.catalogue.length} total`}
      >
        <DataTable
          columns={["Item", "Category", "Connectors", "Environments", "References", "Status", ""]}
          rows={lab.catalogue.map((c) => [
            <div key="q">
              <div className="table-title">{c.question}</div>
              <div className="table-meta">{c.outcome}</div>
            </div>,
            c.category,
            c.connectors.join(", "),
            c.environmentIds.join(", "),
            [c.demandId, c.intentId].filter(Boolean).join(" · "),
            <Badge key="s">{c.status}</Badge>,
            c.status === "Published" ? (
              <Button key="b" size="sm" variant="outline" onClick={() => setStatus(c, "Withdrawn")}>
                Withdraw
              </Button>
            ) : (
              <Button
                key="b"
                size="sm"
                onClick={() => setStatus(c, "Published")}
                aria-label={`Publish ${c.id}`}
              >
                Publish
              </Button>
            ),
          ])}
        />
      </Panel>
      <NewItem
        open={create}
        onClose={() => setCreate(false)}
        programs={domain.programs.map((p) => p.id)}
      />
    </>
  );
}
function NewItem({
  open,
  onClose,
  programs,
}: {
  open: boolean;
  onClose: () => void;
  programs: string[];
}) {
  const { transact, domain, lab } = useStudio();
  const [f, setF] = useState({
    demandId: "DEM-P01",
    question: "",
    outcome: "",
    category: "Accounts Receivable",
    programId: "PRG-001",
    guidance: "",
  });
  const [error, setError] = useState("");
  function save() {
    try {
      transact(({ lab }) => {
        if (!f.question.trim()) throw new Error("A partner-facing question is required.");
        const demand = domain.demands.find((d) => d.id === f.demandId);
        const method = methods.find((m) => m.demandId === f.demandId);
        const envs = lab.environments.filter(
          (e) =>
            e.status === "Available" &&
            e.programIds.includes(f.programId) &&
            (method?.workflow
              ? e.type === "Simulated Workflow Environment"
              : e.type !== "Simulated Workflow Environment"),
        );
        lab.catalogue.push({
          id: `CAT-${String(lab.catalogue.length + 1).padStart(3, "0")}`,
          programId: f.programId,
          question: f.question,
          outcome: f.outcome,
          category: f.category,
          connectors: [...new Set(envs.flatMap((e) => e.connectors))],
          environmentIds: envs.map((e) => e.id),
          maturity: "Experimental",
          guidance: f.guidance,
          demandId: f.demandId,
          intentId: demand?.entityIds[0] ?? "",
          methodId: method?.id ?? "",
          status: "Draft",
          history: ["Draft created; internal only until published."],
        });
      });
      toast.success("Draft catalogue item created");
      setError("");
      onClose();
    } catch (e) {
      setError(errorText(e));
    }
  }
  return (
    <Modal title="New catalogue item" open={open} onClose={onClose}>
      <div className="form-grid">
        <Field label="Program">
          <Select
            label="Program"
            value={f.programId}
            options={programs}
            onChange={(v) => setF({ ...f, programId: v })}
          />
        </Field>
        <Field label="Internal demand reference">
          <Select
            label="Demand reference"
            value={f.demandId}
            options={domain.demands.map((d) => d.id)}
            onChange={(v) => setF({ ...f, demandId: v })}
          />
        </Field>
        <Field label="Partner-facing question" full>
          <input
            className="studio-input"
            value={f.question}
            onChange={(e) => setF({ ...f, question: e.target.value })}
          />
        </Field>
        <Field label="Business outcome" full>
          <input
            className="studio-input"
            value={f.outcome}
            onChange={(e) => setF({ ...f, outcome: e.target.value })}
          />
        </Field>
        <Field label="Business category">
          <input
            className="studio-input"
            value={f.category}
            onChange={(e) => setF({ ...f, category: e.target.value })}
          />
        </Field>
        <Field label="Experimentation guidance">
          <input
            className="studio-input"
            value={f.guidance}
            onChange={(e) => setF({ ...f, guidance: e.target.value })}
          />
        </Field>
      </div>
      <p className="text-xs text-muted-foreground">
        {lab.environments.length} environments registered. Items start as Draft.
      </p>
      {error && <div className="inline-error">{error}</div>}
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={save}>Create draft</Button>
      </div>
    </Modal>
  );
}
