import type { DatabaseSync } from "node:sqlite";
import type { Snapshot } from "../shared/finance.ts";
import type { FinancialInsight } from "../shared/insights.ts";
import { addDays, period, today } from "../shared/dates.ts";
import { monthlySummary } from "./ledger.ts";
import { bills } from "./obligations.ts";

export function financialInsights(
  db: DatabaseSync,
  user: string,
  state: Snapshot,
): FinancialInsight[] {
  const date = today();
  const month = date.slice(0, 7);
  const current = monthlySummary(db, user, month);
  const due = bills(db, user, date, addDays(date, 14)).reduce(
    (sum, bill) => sum + bill.unfunded,
    0,
  );
  const target =
    state.profile.monthlyEssentials * state.profile.emergencyMonths;
  const activeGoal = state.goals.find(
    (goal) =>
      (!goal.status || goal.status === "active") && goal.saved < goal.target,
  );
  const previous = current.previousMonth;
  const completed = monthlySummary(db, user, previous);
  const earlier = monthlySummary(db, user, completed.previousMonth);
  const insights: FinancialInsight[] = [];
  if (due > 0)
    insights.push({ kind: "unfunded", amount: due, action: "/bills" });
  if (current.netCashFlow < 0)
    insights.push({
      kind: "negative",
      amount: -current.netCashFlow,
      action: "/transactions",
    });
  if (!state.profile.monthlyEssentials)
    insights.push({ kind: "essentials", action: "/settings" });
  else if (state.balances.emergency < target)
    insights.push({
      kind: "emergency",
      amount: target - state.balances.emergency,
      action: "/plan",
    });
  if (
    !completed.incomplete &&
    !earlier.incomplete &&
    earlier.expenses > 0 &&
    completed.expenses > earlier.expenses
  )
    insights.push({
      kind: "spending",
      amount: completed.expenses - earlier.expenses,
      action: "/analytics",
    });
  if (activeGoal)
    insights.push({
      kind: "goal",
      amount: activeGoal.target - activeGoal.saved,
      action: "/goals",
    });
  if (
    state.profile.incomeType === "irregular" &&
    !completed.incomplete &&
    !earlier.incomplete &&
    completed.income !== earlier.income
  )
    insights.push({ kind: "irregular", action: "/analytics" });
  if (target && state.balances.emergency >= target)
    insights.push({ kind: "positive", action: "/plan" });
  return insights.slice(0, 3);
}
