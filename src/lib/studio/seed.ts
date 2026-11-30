import type { Domain, Repository, Entity } from "./model";
const groups: [string, string[]][] = [
  [
    "Financial Health",
    [
      "Assess Business Financial Performance",
      "Retrieve Working Capital Position",
      "Assess Short-Term Financial Obligations",
    ],
  ],
  [
    "Revenue And Profitability",
    [
      "Retrieve Revenue",
      "Analyze Gross Profit Margin",
      "Analyze Profitability by Product or Service",
    ],
  ],
  [
    "Accounts Receivable",
    [
      "Retrieve Outstanding Customer Receivables",
      "Retrieve Overdue Customer Invoices",
      "Analyze Receivables Ageing",
      "Prioritize Customer Collections",
      "Analyze Customer Payment Behaviour",
    ],
  ],
  [
    "Accounts Payable",
    [
      "Retrieve Outstanding Supplier Payables",
      "Retrieve Overdue Supplier Invoices",
      "Retrieve Upcoming Supplier Payment Obligations",
    ],
  ],
  [
    "Cash Flow And Liquidity",
    [
      "Retrieve Current Cash Position",
      "Explain Profit-Cash Discrepancy",
      "Forecast Short-Term Cash Position",
    ],
  ],
  [
    "Expenses And Cost Control",
    ["Analyze Expense Categories", "Identify Expense Increases", "Identify Unusual Expenses"],
  ],
  [
    "Inventory And Purchases",
    ["Retrieve Inventory Value", "Identify Slow-Moving Inventory", "Identify Below-Cost Sales"],
  ],
  [
    "Tax And Statutory Compliance",
    ["Retrieve Recorded Tax Liabilities", "Identify Missing Transaction Tax Information"],
  ],
  [
    "Accounting Integrity",
    [
      "Identify Unreconciled Bank Transactions",
      "Identify Potential Duplicate Supplier Invoices",
      "Identify Suspense Account Transactions",
    ],
  ],
  [
    "Financial Planning And Advisory",
    ["Calculate Break-Even Revenue", "Analyze Budget Versus Actual Performance"],
  ],
];
export function seed(): { domain: Domain; repository: Repository } {
  const entities: Entity[] = [];
  groups.forEach(([name, names], t) => {
    const topicId = `TOP-${String(t + 1).padStart(3, "0")}`;
    entities.push({
      id: topicId,
      kind: "Topics",
      name,
      description: `Conversational knowledge for ${name.toLowerCase()}.`,
      status: "Active",
      topicId: "",
      intentIds: [],
      coverage: {},
      operationId: topicId,
    });
    names.forEach((name) => {
      const index = entities.filter((e) => e.kind === "Intents").length + 1;
      const eid = `INT-${String(index).padStart(3, "0")}`;
      const connectorDemo = eid === "INT-012";
      const published = name === "Retrieve Overdue Customer Invoices" || connectorDemo;
      entities.push({
        id: eid,
        kind: "Intents",
        name,
        description: `Understand and fulfill the objective: ${name.toLowerCase()}.`,
        status: published
          ? "Published"
          : index % 4 === 0
            ? "Under Development"
            : "Under Exploration",
        topicId,
        intentIds: [],
        coverage: {
          TallyPrime: published
            ? "Published"
            : index % 3 === 0
              ? "Under Development"
              : "Under Exploration",
          "QuickBooks Online": connectorDemo ? "Not Started" : "Under Exploration",
          Xero: "Not Started",
          Sage: "Not Started",
        },
        operationId: eid,
      });
    });
  });
  const questions = [
    "Which customer invoices are overdue?",
    "Show me overdue invoices for this month.",
    "Who owes us money past their due date?",
    "Which customers should we follow up with first?",
    "How should I prioritize our collections?",
    "We are profitable, so why are we running out of cash?",
    "Explain the difference between profit and cash in the bank.",
    "Are any supplier invoices recorded twice?",
    "Can you identify potential duplicate bills?",
    "Create follow-up tasks for overdue customer invoices.",
    "What is our revenue this quarter?",
    "How has our gross margin changed?",
    "What do we owe our suppliers?",
    "What payments are coming up next week?",
    "Which expenses increased the most?",
    "How much inventory do we have?",
    "Which products are not moving?",
    "Are there unreconciled bank transactions?",
    "How much revenue do we need to break even?",
    "How does our budget compare with actuals?",
    "What tax liabilities are recorded?",
    "What is our current working capital?",
    "Why did our cash balance drop?",
    "What are our outstanding receivables?",
  ];
  const programNames = [
    "Financial Intelligence",
    "Workforce Intelligence",
    "Hospitality Intelligence",
    "Community Intelligence",
  ];
  const programs = programNames.map((name, i) => ({
    id: `PRG-00${i + 1}`,
    name,
    description:
      i === 0
        ? "A collaborative discovery program for financial questions, analytical requirements and cross-application workflows."
        : `Explore business intelligence requirements across ${name.split(" ")[0]?.toLowerCase()}.`,
    objective:
      i === 0
        ? "Make financial intelligence actionable across TallyPrime and QuickBooks Online."
        : "Discover and validate business intelligence requirements.",
    industry: ["Financial Services", "Human Resources", "Hospitality", "Community"][i] ?? "",
    owner: ["Ananya Rao", "Marcus Chen", "Priya Sharma", "Daniel Brooks"][i] ?? "",
    connectors: i === 0 ? ["TallyPrime", "QuickBooks Online"] : [],
    participants: i === 0 ? ["Ananya Rao", "Marcus Chen", "Priya Sharma"] : ["Daniel Brooks"],
    status: i === 0 ? "Active" : "Draft",
    created: "2026-11-01",
    updated: "2026-11-29",
    history: [
      "Synthetic program created on 2026-11-01.",
      "Reference participants and connector associations initialized.",
    ],
    entityIds: i === 0 ? ["TOP-003", "INT-008"] : i === 2 ? ["TOP-003", "INT-008"] : [],
  }));
  const sources = [
    "Aura unanswered question",
    "Partner submission",
    "CIA engagement",
    "Internal product team",
    "Curated catalogue",
    "Aura unsatisfactory answer",
  ];
  const submissions = Array.from({ length: 48 }, (_, i) => ({
    id: `SUB-${String(i + 1).padStart(3, "0")}`,
    question: questions[i % questions.length] ?? "",
    source: sources[i % sources.length] ?? "",
    sourceRef: `SYNTHETIC-${i + 1}`,
    partner: i % 6 === 1 ? "Northstar Advisory" : "",
    submittedBy: ["Ananya Rao", "Marcus Chen", "Priya Sharma"][i % 3] ?? "",
    created: `2026-11-${String(29 - Math.floor(i / 4)).padStart(2, "0")}T09:30:00Z`,
    programId: "PRG-001",
    connector: i % 3 === 0 ? "QuickBooks Online" : "TallyPrime",
    context: "Synthetic financial intelligence requirement.",
    priority: (i % 4 === 0 ? "High" : i % 4 === 3 ? "Low" : "Medium") as "High" | "Medium" | "Low",
    visibility: i % 6 === 1 ? "Partner Private" : "Internal",
    status: i < 10 ? "Linked to Demand" : i < 22 ? "Under Review" : "New",
    owner: "Ananya Rao",
    demandId: i < 10 ? `DEM-P0${i < 3 ? 1 : i < 5 ? 2 : i < 7 ? 3 : i < 9 ? 4 : 5}` : "",
    history: ["Received from synthetic source; original wording preserved."],
  }));
  const titles = [
    "Retrieve overdue customer invoices",
    "Prioritize customer collections",
    "Explain why a profitable business is short of cash",
    "Identify potential duplicate supplier invoices",
    "Create collection follow-up tasks",
  ];
  const demands = titles.map((title, i) => ({
    id: `DEM-P0${i + 1}`,
    title,
    outcome:
      [
        "Reduce overdue receivables and improve visibility.",
        "Focus collections on the highest-impact customers.",
        "Understand cash constraints despite profitability.",
        "Prevent duplicate payments and improve accounting integrity.",
        "Coordinate collection activity across accounting and CRM.",
      ][i] ?? "",
    submissionIds: submissions.filter((s) => s.demandId === `DEM-P0${i + 1}`).map((s) => s.id),
    programIds: ["PRG-001"],
    owner: ["Ananya Rao", "Marcus Chen", "Priya Sharma"][i % 3] ?? "",
    priority: (i === 3 ? "Medium" : "High") as "High" | "Medium",
    connectors: ["TallyPrime", "QuickBooks Online"],
    entityIds:
      i === 4
        ? []
        : [
            entities.find(
              (e) =>
                e.kind === "Intents" &&
                e.name.toLowerCase() ===
                  [
                    "retrieve overdue customer invoices",
                    "prioritize customer collections",
                    "explain profit-cash discrepancy",
                    "identify potential duplicate supplier invoices",
                  ][i],
            )?.id ?? "",
          ],
    classification:
      i === 4 ? "New Action or Workflow" : i === 0 ? "Missing Connector Support" : "New Intent",
    status: i < 3 ? "Under Exploration" : i === 3 ? "Shortlisted" : "Under Review",
    updated: "2026-11-29T10:00:00Z",
    history: [
      "Pilot demand created from synthetic submissions.",
      "Assigned to Financial Intelligence.",
    ],
  }));
  questions.slice(0, 18).forEach((name, i) => {
    const eid = `UTT-${String(i + 1).padStart(3, "0")}`;
    entities.push({
      id: eid,
      kind: "Utterances",
      name,
      description: "Curated, synthetic example. No customer-specific identifiers.",
      status: i < 8 ? "Approved" : "Draft",
      topicId: "",
      intentIds:
        i < 12 ? [i < 3 ? "INT-008" : i < 5 ? "INT-010" : i < 7 ? "INT-016" : "INT-027"] : [],
      coverage: {},
      operationId: eid,
    });
  });
  [
    ["Customer Collections Intelligence", ["INT-008", "INT-010", "INT-011"]],
    ["Cash Position Analysis", ["INT-015", "INT-016", "INT-017"]],
    ["Accounting Integrity Review", ["INT-026", "INT-027", "INT-028"]],
  ].forEach(([name, ids], i) => {
    const eid = `SKL-00${i + 1}`;
    entities.push({
      id: eid,
      kind: "Business Skills",
      name: String(name),
      description:
        "Reusable business objective fulfillment. Detailed configuration is owned by AI Studio.",
      status: "Under Exploration",
      topicId: "",
      intentIds: Array.isArray(ids) ? ids : [],
      coverage: {},
      operationId: eid,
    });
  });
  return {
    domain: { submissions, demands, programs },
    repository: { entities, unavailable: false, connectorDemoVersion: 1 },
  };
}
