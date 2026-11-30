import { useState } from "react";
import { BadgeCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useStudio } from "@/lib/studio/store";
import { contexts, contextStatus, markValidated, orgName } from "@/lib/studio/lab";
import { Badge, PageHeader, Panel } from "./shared";
import { DataTable, errorText } from "./lab-ui";

import { GoldenCaseAction } from "./golden-cases";
export function ValidationsPage({ revision = "" }: { revision?: string }) {
  const { domain, lab, transact, identity } = useStudio();
  const [error, setError] = useState("");
  const list = contexts(domain, lab)
    .filter(
      (c) =>
        !revision ||
        lab.validations.some(
          (v) => v.revisionId === revision && v.demandId === c.demandId && v.context === c.context,
        ),
    )
    .map((c) => ({
      ...c,
      s: contextStatus(lab, c.demandId, c.context),
    }));
  const records = lab.validations.filter((v) => !revision || v.revisionId === revision);
  const demandIds = [...new Set(list.map((c) => c.demandId))];
  return (
    <>
      <PageHeader
        title="Validations"
        description="Business, data and technical validation per implementation context. Evaluation and graduation use the effective current validation status."
      />
      <div className="reference-banner">
        <span>
          Validation progress here is separate from production implementation maturity owned by AI
          Studio. A Validated context also requires applicable approved Golden evidence before
          engineering handoff.
        </span>
      </div>
      {error && <div className="inline-error mb-4">{error}</div>}
      <div className="grid gap-6">
        {demandIds.map((d) => {
          const rows = list.filter((c) => c.demandId === d);
          const done = rows.filter((c) => c.s.validated).length;
          return (
            <Panel
              key={d}
              title={`${d} · ${rows[0]?.title}`}
              description={`${done} of ${rows.length} implementation contexts validated`}
            >
              <DataTable
                columns={[
                  "Context",
                  "Revision",
                  "Business",
                  "Data",
                  "Technical",
                  "Status",
                  "Golden evidence",
                  "",
                ]}
                rows={rows.map((c) => [
                  c.context,
                  c.s.revisionId || "No completed run",
                  ...c.s.states.map((x) => (
                    <span
                      key={x.dimension}
                      title={
                        x.record ? `${x.record.reviewer} · ${orgName(x.record.reviewerOrgId)}` : ""
                      }
                    >
                      <Badge>{x.state}</Badge>
                    </span>
                  )),
                  c.s.validated ? (
                    <Badge key="v">Validated</Badge>
                  ) : (
                    <span key="v" className="text-[10px] text-muted-foreground">
                      {c.s.previousMark
                        ? `Previously validated ${c.s.previousMark.revisionId}; `
                        : ""}
                      {c.s.blockers.length} open item{c.s.blockers.length === 1 ? "" : "s"}
                    </span>
                  ),
                  c.s.experiment ? (
                    <GoldenCaseAction
                      key="case"
                      experimentId={c.s.experiment.id}
                      revisionId={c.s.revisionId}
                    />
                  ) : (
                    "—"
                  ),
                  <Button
                    key="m"
                    size="sm"
                    variant="outline"
                    disabled={c.s.validated}
                    aria-label={`Mark ${c.demandId} ${c.context} validated`}
                    title={
                      c.s.experiment?.visibility === "Program Shared"
                        ? "Mark validated and publish the result to authorized reviewers of this revision"
                        : undefined
                    }
                    onClick={() => {
                      try {
                        transact(({ lab }) => markValidated(lab, identity, c.demandId, c.context));
                        setError("");
                        toast.success(`${c.demandId} · ${c.context} marked Validated`);
                      } catch (e) {
                        setError(errorText(e));
                      }
                    }}
                  >
                    <BadgeCheck />
                    Mark Validated
                  </Button>,
                ])}
              />
            </Panel>
          );
        })}
        <Panel
          title="Validation records"
          description={
            revision
              ? `Records for ${revision}`
              : "Append-only history; earlier decisions remain on the revision they reviewed."
          }
        >
          <DataTable
            columns={[
              "Record",
              "Context",
              "Revision",
              "Fixture",
              "Dimension",
              "Decision",
              "Reviewer",
              "Comments",
              "Timestamp",
            ]}
            rows={[...records]
              .reverse()
              .map((v) => [
                v.id,
                `${v.demandId} · ${v.context}`,
                v.revisionId,
                v.fixtureVersion,
                v.dimension,
                <Badge key="d">{v.decision}</Badge>,
                `${v.reviewer} · ${orgName(v.reviewerOrgId)}`,
                v.justification ? `${v.comments} (Justification: ${v.justification})` : v.comments,
                v.timestamp.slice(0, 16).replace("T", " "),
              ])}
          />
        </Panel>
      </div>
    </>
  );
}
