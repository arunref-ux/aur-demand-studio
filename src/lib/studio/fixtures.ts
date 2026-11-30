// Synthetic accounting fixtures for Phase 2 experimentation. Each dataset is stored once and
// referenced by ID and version from test environments and experiment runs; never copied.
export interface Invoice {
  ref: string;
  customerId: string;
  issued: string;
  due: string;
  amount: number;
  paid: number;
}
export interface Payment {
  customerId: string;
  date: string;
  amount: number;
  daysLate: number;
}
export interface Bill {
  ref: string;
  supplierId: string;
  supplierInvoiceNo: string;
  date: string;
  amount: number;
  paid: number;
}
export interface Fixture {
  id: string;
  version: string;
  referenceDate: string;
  currency: string;
  profile: string;
  customers: { id: string; name: string }[];
  suppliers: { id: string; name: string }[];
  invoices: Invoice[];
  payments: Payment[];
  bills: Bill[];
  revenue: { label: string; amount: number }[];
  expenses: { label: string; amount: number }[];
  costOfSales: number;
  depreciation: number;
  openingCash: number;
  receivablesOpening: number;
  inventoryOpening: number;
  inventoryClosing: number;
  payablesOpening: number;
  capitalExpenditure: number;
  loanRepayment: number;
  hasInventory: boolean;
}
type InvoiceRow = [number, string, string, number, number];
type BillRow = [number, string, string, number, number];
type PaymentRow = [number, string, number, number];
interface Pattern {
  profile: string;
  invoices: InvoiceRow[];
  payments: PaymentRow[];
  bills: BillRow[];
  revenue: [string, number][];
  expenses: [string, number][];
  costOfSales: number;
  depreciation: number;
  openingCash: number;
  receivablesOpening: number;
  inventoryOpening: number;
  inventoryClosing: number;
  payablesOpening: number;
  capitalExpenditure: number;
  loanRepayment: number;
}
const wholesale: Pattern = {
  profile: "Wholesale and distribution",
  invoices: [
    [0, "2026-08-05", "2026-09-04", 18400, 0],
    [0, "2026-09-12", "2026-10-12", 9600, 4000],
    [1, "2026-07-20", "2026-08-19", 12750, 0],
    [2, "2026-09-25", "2026-10-25", 6300, 0],
    [2, "2026-10-10", "2026-11-09", 7400, 0],
    [3, "2026-08-28", "2026-09-27", 22100, 10000],
    [4, "2026-10-01", "2026-10-31", 5200, 5200],
    [4, "2026-10-15", "2026-11-14", 8800, 0],
    [1, "2026-06-30", "2026-07-30", 4150, 0],
  ],
  payments: [
    [0, "2026-07-02", 11200, 4],
    [0, "2026-08-01", 9800, 2],
    [0, "2026-10-20", 4000, 8],
    [1, "2026-05-20", 5100, 35],
    [1, "2026-06-25", 7300, 41],
    [2, "2026-08-03", 5900, 15],
    [2, "2026-09-01", 6100, 12],
    [3, "2026-07-28", 15000, 22],
    [3, "2026-10-05", 10000, 8],
    [4, "2026-10-29", 5200, 0],
  ],
  bills: [
    [0, "GS-1180", "2026-10-02", 42000, 42000],
    [1, "INV-4471", "2026-10-03", 3250, 0],
    [1, "INV-4471", "2026-10-05", 3250, 0],
    [2, "A-2209", "2026-10-12", 1980, 0],
    [2, "A-2209-1", "2026-10-14", 1980, 0],
    [3, "FR-778", "2026-10-18", 5600, 0],
    [0, "GS-1192", "2026-10-22", 38500, 0],
  ],
  revenue: [
    ["Product sales", 236000],
    ["Delivery charges", 12000],
  ],
  expenses: [
    ["Salaries", 30400],
    ["Warehouse rent", 9000],
    ["Freight", 8200],
    ["Utilities", 4800],
  ],
  costOfSales: 161000,
  depreciation: 6200,
  openingCash: 64000,
  receivablesOpening: 41200,
  inventoryOpening: 58000,
  inventoryClosing: 71500,
  payablesOpening: 30100,
  capitalExpenditure: 9000,
  loanRepayment: 5000,
};
const services: Pattern = {
  profile: "Professional services",
  invoices: [
    [0, "2026-08-01", "2026-08-31", 14500, 0],
    [0, "2026-10-01", "2026-10-31", 14500, 0],
    [1, "2026-09-05", "2026-10-05", 8200, 3000],
    [2, "2026-07-15", "2026-08-14", 6900, 0],
    [2, "2026-09-15", "2026-10-15", 6900, 6900],
    [3, "2026-09-20", "2026-10-20", 11250, 0],
  ],
  payments: [
    [0, "2026-06-28", 14500, 27],
    [0, "2026-07-30", 14500, 29],
    [1, "2026-08-08", 8200, 3],
    [1, "2026-10-12", 3000, 7],
    [2, "2026-06-20", 6900, 48],
    [2, "2026-10-15", 6900, 0],
    [3, "2026-09-18", 11250, 1],
  ],
  bills: [
    [0, "CL-301", "2026-10-04", 4200, 4200],
    [1, "WS-2025-118", "2026-10-09", 2750, 0],
    [1, "WS-2025-118", "2026-10-09", 2750, 0],
    [2, "CO-77", "2026-10-20", 3900, 0],
  ],
  revenue: [
    ["Advisory fees", 88000],
    ["Retainers", 8000],
  ],
  expenses: [
    ["Consultant salaries", 48500],
    ["Office rent", 7000],
    ["Software subscriptions", 3600],
    ["Travel", 2400],
  ],
  costOfSales: 0,
  depreciation: 2400,
  openingCash: 41000,
  receivablesOpening: 24000,
  inventoryOpening: 0,
  inventoryClosing: 0,
  payablesOpening: 6100,
  capitalExpenditure: 4000,
  loanRepayment: 2500,
};
function build(
  fxId: string,
  pattern: Pattern,
  currency: string,
  factor: number,
  customers: string[],
  suppliers: string[],
  refPrefix: string,
  billPrefix: string,
): Fixture {
  const m = (n: number) => n * factor;
  const cid = (i: number) => `${fxId}-C${i + 1}`;
  const sid = (i: number) => `${fxId}-S${i + 1}`;
  return {
    id: fxId,
    version: "1.0.0",
    referenceDate: "2026-10-31",
    currency,
    profile: pattern.profile,
    customers: customers.map((name, i) => ({ id: cid(i), name })),
    suppliers: suppliers.map((name, i) => ({ id: sid(i), name })),
    invoices: pattern.invoices.map(([c, issued, due, amount, paid], i) => ({
      ref: `${refPrefix}${String(101 + i).padStart(4, "0")}`,
      customerId: cid(c),
      issued,
      due,
      amount: m(amount),
      paid: m(paid),
    })),
    payments: pattern.payments.map(([c, date, amount, daysLate]) => ({
      customerId: cid(c),
      date,
      amount: m(amount),
      daysLate,
    })),
    bills: pattern.bills.map(([s, no, date, amount, paid], i) => ({
      ref: `${billPrefix}${String(201 + i).padStart(4, "0")}`,
      supplierId: sid(s),
      supplierInvoiceNo: no,
      date,
      amount: m(amount),
      paid: m(paid),
    })),
    revenue: pattern.revenue.map(([label, amount]) => ({ label, amount: m(amount) })),
    expenses: pattern.expenses.map(([label, amount]) => ({ label, amount: m(amount) })),
    costOfSales: m(pattern.costOfSales),
    depreciation: m(pattern.depreciation),
    openingCash: m(pattern.openingCash),
    receivablesOpening: m(pattern.receivablesOpening),
    inventoryOpening: m(pattern.inventoryOpening),
    inventoryClosing: m(pattern.inventoryClosing),
    payablesOpening: m(pattern.payablesOpening),
    capitalExpenditure: m(pattern.capitalExpenditure),
    loanRepayment: m(pattern.loanRepayment),
    hasInventory: pattern.inventoryOpening > 0 || pattern.inventoryClosing > 0,
  };
}
export const fixtures: Record<string, Fixture> = {
  "FX-TALLY-IN-01": build(
    "FX-TALLY-IN-01",
    wholesale,
    "INR",
    80,
    [
      "Shree Ganesh Traders",
      "Kaveri Distributors",
      "Mehta Agro Supplies",
      "Lotus Retail LLP",
      "Deccan Hardware Co.",
    ],
    ["Sahyadri Packaging", "Indus Logistics", "Prakash Stationers", "Konkan Freight Lines"],
    "TS/26/",
    "PB/26/",
  ),
  "FX-TALLY-IN-02": build(
    "FX-TALLY-IN-02",
    services,
    "INR",
    80,
    ["Kestrel Legal Associates", "Orchid Design Studio", "Ridgeway Clinics", "Northfield Schools"],
    ["CloudLedger India", "Workspace Suites", "Coastal Office Supplies"],
    "TPS/26/",
    "TPB/26/",
  ),
  "FX-QB-US-01": build(
    "FX-QB-US-01",
    wholesale,
    "USD",
    1,
    [
      "Harbor Supply Co.",
      "Pinecrest Distributors",
      "Atlas Retail Group",
      "Bluewater Foods",
      "Summit Hardware",
    ],
    ["Granite Packaging", "Riverside Logistics", "Acme Office Goods", "Frontier Freight"],
    "INV-",
    "BILL-",
  ),
  "FX-QB-US-02": build(
    "FX-QB-US-02",
    services,
    "USD",
    1,
    ["Kestrel Legal LLP", "Orchid Design Co.", "Ridgeway Clinics", "Northfield Schools"],
    ["CloudLedger Inc.", "WorkSpace Suites", "Coastline Office Supply"],
    "INV-",
    "BILL-",
  ),
};
export interface TaskFixture {
  id: string;
  version: string;
  referenceDate: string;
  assignees: string[];
}
export const taskFixtures: Record<string, TaskFixture> = {
  "FX-AURUMI-TASKS-01": {
    id: "FX-AURUMI-TASKS-01",
    version: "1.0.0",
    referenceDate: "2026-10-31",
    assignees: ["Priya Sharma (synthetic)", "Daniel Brooks (synthetic)", "Marcus Chen (synthetic)"],
  },
};
export function fixtureVersion(fxId: string) {
  return fixtures[fxId]?.version ?? taskFixtures[fxId]?.version ?? "";
}
const day = 86_400_000;
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / day);
}
export function addDays(date: string, n: number) {
  return new Date(Date.parse(date) + n * day).toISOString().slice(0, 10);
}
export function money(fx: Pick<Fixture, "currency">, n: number) {
  return new Intl.NumberFormat(fx.currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency: fx.currency,
    maximumFractionDigits: 0,
  }).format(n);
}
const name = (fx: Fixture, cid: string) => fx.customers.find((c) => c.id === cid)?.name ?? cid;
export function overdueInvoices(fx: Fixture) {
  return fx.invoices
    .filter((i) => i.amount - i.paid > 0 && i.due < fx.referenceDate)
    .map((i) => ({
      ...i,
      customer: name(fx, i.customerId),
      outstanding: i.amount - i.paid,
      daysOverdue: daysBetween(i.due, fx.referenceDate),
    }))
    .sort((a, b) => b.daysOverdue - a.daysOverdue);
}
export function paymentBehaviour(fx: Fixture, customerId: string) {
  const list = fx.payments.filter((p) => p.customerId === customerId);
  const avg = list.length ? list.reduce((s, p) => s + p.daysLate, 0) / list.length : 0;
  const label = avg <= 5 ? "Pays on time" : avg <= 20 ? "Occasionally late" : "Habitually late";
  return { averageDaysLate: Math.round(avg * 10) / 10, payments: list.length, label };
}
export interface Priority {
  rank: number;
  customer: string;
  customerId: string;
  overdue: number;
  invoices: number;
  oldestDays: number;
  behaviour: ReturnType<typeof paymentBehaviour>;
  score: number;
  reason: string;
}
function customerOverdue(fx: Fixture) {
  const rows = overdueInvoices(fx);
  return fx.customers
    .map((c) => {
      const mine = rows.filter((r) => r.customerId === c.id);
      return {
        customerId: c.id,
        customer: c.name,
        overdue: mine.reduce((s, r) => s + r.outstanding, 0),
        invoices: mine.length,
        oldestDays: Math.max(0, ...mine.map((r) => r.daysOverdue)),
        behaviour: paymentBehaviour(fx, c.id),
      };
    })
    .filter((c) => c.overdue > 0);
}
export function prioritiseByBalance(fx: Fixture): Priority[] {
  return customerOverdue(fx)
    .sort((a, b) => b.overdue - a.overdue)
    .map((c, i) => ({
      ...c,
      rank: i + 1,
      score: c.overdue,
      reason: `Ranked by overdue balance of ${money(fx, c.overdue)}.`,
    }));
}
// Synthetic prioritization rule: 50% overdue balance, 30% oldest ageing (capped at 90 days),
// 20% average days late in recorded payments (capped at 45 days).
export function prioritiseWeighted(fx: Fixture): Priority[] {
  const list = customerOverdue(fx);
  const max = Math.max(1, ...list.map((c) => c.overdue));
  return list
    .map((c) => {
      const score =
        (c.overdue / max) * 50 +
        (Math.min(c.oldestDays, 90) / 90) * 30 +
        (Math.min(c.behaviour.averageDaysLate, 45) / 45) * 20;
      return {
        ...c,
        score: Math.round(score * 10) / 10,
        reason: `${money(fx, c.overdue)} overdue; oldest invoice ${c.oldestDays} days overdue; ${c.behaviour.label.toLowerCase()} (avg ${c.behaviour.averageDaysLate} days late).`,
      };
    })
    .sort((a, b) => b.score - a.score)
    .map((c, i) => ({ ...c, rank: i + 1 }));
}
export function cashReconciliation(fx: Fixture) {
  const revenue = fx.revenue.reduce((s, r) => s + r.amount, 0);
  const expenses = fx.expenses.reduce((s, r) => s + r.amount, 0);
  const netProfit = revenue - fx.costOfSales - expenses - fx.depreciation;
  const receivablesClosing = fx.invoices.reduce((s, i) => s + i.amount - i.paid, 0);
  const payablesClosing = fx.bills.reduce((s, b) => s + b.amount - b.paid, 0);
  const lines = [
    { label: "Net profit", amount: netProfit },
    { label: "Add back depreciation (non-cash)", amount: fx.depreciation },
    {
      label: "Increase in receivables",
      amount: -(receivablesClosing - fx.receivablesOpening),
    },
    {
      label: fx.hasInventory ? "Increase in inventory" : "Inventory movement (not applicable)",
      amount: -(fx.inventoryClosing - fx.inventoryOpening),
    },
    { label: "Increase in payables", amount: payablesClosing - fx.payablesOpening },
    { label: "Capital expenditure (investing)", amount: -fx.capitalExpenditure },
    { label: "Loan repayment (financing)", amount: -fx.loanRepayment },
  ];
  const netCashMovement = lines.reduce((s, l) => s + l.amount, 0);
  return {
    revenue,
    expenses,
    netProfit,
    receivablesClosing,
    payablesClosing,
    lines,
    netCashMovement,
    openingCash: fx.openingCash,
    closingCash: fx.openingCash + netCashMovement,
  };
}
export function duplicateSupplierInvoices(fx: Fixture) {
  const groups: { supplier: string; bills: Bill[]; reason: string }[] = [];
  const used = new Set<string>();
  fx.bills.forEach((a) => {
    if (used.has(a.ref)) return;
    const matches = fx.bills.filter(
      (b) =>
        b.ref !== a.ref &&
        !used.has(b.ref) &&
        b.supplierId === a.supplierId &&
        (b.supplierInvoiceNo === a.supplierInvoiceNo ||
          (b.amount === a.amount && Math.abs(daysBetween(a.date, b.date)) <= 7)),
    );
    if (!matches.length) return;
    const all = [a, ...matches];
    all.forEach((b) => used.add(b.ref));
    groups.push({
      supplier: fx.suppliers.find((s) => s.id === a.supplierId)?.name ?? a.supplierId,
      bills: all,
      reason: all.every((b) => b.supplierInvoiceNo === a.supplierInvoiceNo)
        ? "Same supplier and same supplier invoice number"
        : "Same supplier and amount within 7 days; similar invoice numbers",
    });
  });
  return groups;
}
