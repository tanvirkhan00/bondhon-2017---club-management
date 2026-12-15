import { ClubProject, ProjectCategory, ProjectExpenseItem, ProjectStatus } from '../types';

export const PROJECT_CATEGORY_META: Record<
  ProjectCategory,
  { label: string; bnLabel: string }
> = {
  livestock: { label: 'Cattle / Livestock', bnLabel: 'গবাদি পশু (গরু/ছাগল)' },
  agriculture: { label: 'Agriculture & Crops', bnLabel: 'কৃষি ও ফসল' },
  real_estate: { label: 'Land / Property', bnLabel: 'জমি ও সম্পত্তি' },
  trade: { label: 'Business / Trade', bnLabel: 'ব্যবসা ও বাণিজ্য' },
  welfare: { label: 'Social / Welfare', bnLabel: 'সামাজিক কল্যাণ' },
  other: { label: 'Other Investment', bnLabel: 'অন্যান্য বিনিয়োগ' },
};

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  { label: string; bnLabel: string; toneClass: string }
> = {
  active: {
    label: 'Active / Running',
    bnLabel: 'চলমান বিনিয়োগ',
    toneClass:
      'bg-[#1D4ED8]/12 text-[#1D4ED8] dark:text-[#60A5FA] border-[#1D4ED8]/30 dark:border-[#60A5FA]/35',
  },
  sold: {
    label: 'Sold / Realized',
    bnLabel: 'বিক্রিত',
    toneClass:
      'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
  },
  completed: {
    label: 'Completed',
    bnLabel: 'সম্পন্ন',
    toneClass:
      'bg-[#0369A1]/12 text-[#0369A1] dark:text-[#38BDF8] border-[#0369A1]/30',
  },
  loss: {
    label: 'Closed at Loss',
    bnLabel: 'ক্ষতিতে সমাপ্ত',
    toneClass:
      'bg-rose-500/12 text-rose-700 dark:text-rose-400 border-rose-500/30',
  },
};

export function normalizeProjectExpenses(raw: unknown): ProjectExpenseItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const title = typeof obj.title === 'string' ? obj.title.trim() : '';
      const amount = Number(obj.amount || 0);
      if (!title || !Number.isFinite(amount) || amount <= 0) return null;
      const itemOut: ProjectExpenseItem = {
        id:
          typeof obj.id === 'string' && obj.id.trim()
            ? obj.id.trim()
            : `pexp-${idx}-${Date.now()}`,
        title,
        amount,
        date:
          typeof obj.date === 'string' && obj.date.trim()
            ? obj.date.trim().substring(0, 10)
            : new Date().toISOString().substring(0, 10),
        notes: typeof obj.notes === 'string' && obj.notes.trim() ? obj.notes.trim() : null,
      };
      return itemOut;
    })
    .filter((item): item is ProjectExpenseItem => item !== null);
}

export function getProjectExtraExpensesTotal(project: Pick<ClubProject, 'project_expenses'>): number {
  return (project.project_expenses || []).reduce(
    (sum, item) => sum + Math.max(0, Number(item.amount || 0)),
    0
  );
}

export function getProjectTotalCost(
  project: Pick<ClubProject, 'purchase_price' | 'project_expenses'>
): number {
  const purchase = Math.max(0, Number(project.purchase_price || 0));
  return purchase + getProjectExtraExpensesTotal(project);
}

export function getProjectNetProfitLoss(
  project: Pick<ClubProject, 'purchase_price' | 'project_expenses' | 'sale_amount' | 'status'>
): {
  totalCost: number;
  saleAmount: number;
  extraExpenses: number;
  netProfitLoss: number;
  isSettled: boolean;
  cashImpact: number;
  roiPct: number | null;
} {
  const purchase = Math.max(0, Number(project.purchase_price || 0));
  const extraExpenses = getProjectExtraExpensesTotal(project);
  const totalCost = purchase + extraExpenses;
  const saleAmount = Math.max(0, Number(project.sale_amount || 0));
  const isSettled = project.status !== 'active';
  const netProfitLoss = isSettled ? saleAmount - totalCost : 0;
  const cashImpact = saleAmount - totalCost;
  const roiPct =
    isSettled && totalCost > 0 ? Math.round((netProfitLoss / totalCost) * 1000) / 10 : null;

  return {
    totalCost,
    saleAmount,
    extraExpenses,
    netProfitLoss,
    isSettled,
    cashImpact,
    roiPct,
  };
}

export interface ClubProjectsAggregate {
  projectCount: number;
  activeCount: number;
  settledCount: number;
  totalPurchaseCost: number;
  totalExtraExpenses: number;
  totalProjectInvested: number;
  activeProjectsCapital: number;
  totalProjectRevenue: number;
  realizedProjectNetPL: number;
  totalProjectCashImpact: number;
  bankProjectCosts: number;
  bankProjectSales: number;
  cashProjectCosts: number;
  cashProjectSales: number;
}

export function aggregateClubProjects(projects: ClubProject[]): ClubProjectsAggregate {
  let activeCount = 0;
  let settledCount = 0;
  let totalPurchaseCost = 0;
  let totalExtraExpenses = 0;
  let totalProjectInvested = 0;
  let activeProjectsCapital = 0;
  let totalProjectRevenue = 0;
  let realizedProjectNetPL = 0;
  let bankProjectCosts = 0;
  let bankProjectSales = 0;

  projects.forEach((p) => {
    const purchase = Math.max(0, Number(p.purchase_price || 0));
    const extra = getProjectExtraExpensesTotal(p);
    const totalCost = purchase + extra;
    const sale = Math.max(0, Number(p.sale_amount || 0));

    totalPurchaseCost += purchase;
    totalExtraExpenses += extra;
    totalProjectInvested += totalCost;
    totalProjectRevenue += sale;

    if (p.funding_source === 'bank') {
      bankProjectCosts += totalCost;
    }
    const returnDest = p.return_destination || p.funding_source;
    if (returnDest === 'bank') {
      bankProjectSales += sale;
    }

    if (p.status === 'active') {
      activeCount += 1;
      activeProjectsCapital += Math.max(0, totalCost - sale);
    } else {
      settledCount += 1;
      realizedProjectNetPL += sale - totalCost;
    }
  });

  const totalProjectCashImpact = totalProjectRevenue - totalProjectInvested;
  const cashProjectCosts = totalProjectInvested - bankProjectCosts;
  const cashProjectSales = totalProjectRevenue - bankProjectSales;

  return {
    projectCount: projects.length,
    activeCount,
    settledCount,
    totalPurchaseCost,
    totalExtraExpenses,
    totalProjectInvested,
    activeProjectsCapital,
    totalProjectRevenue,
    realizedProjectNetPL,
    totalProjectCashImpact,
    bankProjectCosts,
    bankProjectSales,
    cashProjectCosts,
    cashProjectSales,
  };
}
