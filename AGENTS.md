<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Demand Studio architecture
- Keep Demand Studio domain records separate from the mock external AI repository; all entity operations go through AIStudioService to preserve ownership and immutable IDs.
- Expose only the AI service and availability to screens, not its repository; dashboard discovery counts must respect service failures.
- Apply versioned synthetic connector-demo restoration inside the mock adapter once, so existing browser references gain the demo without resetting subsequent exploration.
- Persist the synthetic reference in browser storage after hydration because Cloud was declined; do not represent this as shared storage or production authorization.
- Keep global Demand status in discovery stages; Phase 3 tracks graduation and simulated releases per targeted implementation context, so one connector never graduates another.
- Run all experimentation (internal Workbench and partner Explore) through the single ExperimentationService in src/lib/studio/lab.ts so environment authorization and revision history hold everywhere.
- Enforce partner visibility in lab.ts partner* functions that return partner-facing DTOs; screens never filter internal records themselves, because hiding navigation is not access control.
- Store fixture datasets once in fixtures.ts and reference them by ID and version; experiments record versions instead of copying data.
- Keep validation records append-only and scoped to an answer revision plus connector context, so a new revision never inherits earlier approval.
- Reference partner role permissions through the mock DevHarmony contract (permits), not a local permission table.
- Partner access to experiments goes through canOrgView in lab.ts (deny by default): Partner Private is origin-org only; Program Shared needs publishReview (curated question for private-origin work), membership and evidence-environment access, so sharing never leaks private wording.
- A change of accounting source connector is a new Experiment under the same Demand, never a revision, so connector attribution and validation history stay intact.
- Current Validated status requires the revision mark plus zero current blockers; methods must match the Demand (compatibleMethods) in both create and rerun.

- Keep Golden Cases and Datasets in the separate mock Evaluation adapter and expose EvaluationService only; Demand Studio stores authoritative references, not another catalogue.
- Apply Phase 3 transactions atomically across domain, lab and mock adapters so failed engineering acceptance cannot partially mutate AI lifecycle.
- Persist Phase 3 under additive browser keys without changing the accepted Lab version or resetting prior records; preserve revision-specific publication permissions.
- Freeze engineering evidence at draft creation and reject stale evidence at submission; submitted packages are never rewritten, and downstream acceptance is separate from submission.
- Require a different authorized internal reviewer with independent verification evidence before Golden approval; changed expected outcomes create a new Draft revision.
- Publish downstream partner progress explicitly through the lab service projection after checking revision and evidence access; never expose engineering packages or Evaluation catalogues.
