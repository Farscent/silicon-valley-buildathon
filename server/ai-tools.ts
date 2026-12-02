import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { State } from "./app.ts";
import { monthlySummary } from "./ledger.ts";
import { bills, planContext } from "./obligations.ts";
import { incomeRecommendation } from "./autonomy.ts";
import { today, addDays } from "../shared/dates.ts";
import { MAX_MONEY } from "../shared/finance.ts";
import { getEducationCatalog, educationSources } from "../shared/education.ts";
import { COURSE_ID, courseCopy, coursePath } from "../shared/course.ts";
import { learningContext } from "./education.ts";
import type { Locale } from "../shared/locale.ts";
const names = [
  "financial_summary",
  "monthly_summary",
  "upcoming_bills",
  "emergency_progress",
  "goal_progress",
  "simulate_purchase",
  "verified_plan",
  "curated_education",
] as const;
export const additionalTools = names.map((name) => ({
  type: "function",
  function: {
    name,
    description: `Read-only ${name.replaceAll("_", " ")} using authenticated FinCheck records. No mutations. Currency IDR.`,
    parameters: {
      type: "object",
      properties:
        name === "monthly_summary"
          ? { month: { type: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$" } }
          : name === "simulate_purchase"
            ? { amount: { type: "integer", minimum: 1, maximum: MAX_MONEY } }
            : {},
      required:
        name === "monthly_summary"
          ? ["month"]
          : name === "simulate_purchase"
            ? ["amount"]
            : [],
      additionalProperties: false,
    },
  },
}));
export function userTools(
  db: DatabaseSync,
  userId: string,
  state: State,
  locale: Locale,
) {
  return (name: string, args: unknown) => {
    if (name === "simulate_income") {
      const input = z
        .object({
          amount: z.number().int().min(1).max(MAX_MONEY),
          days: z.number().int().min(1).max(365),
          monthlyEssentials: z.number().int().min(0).max(MAX_MONEY).optional(),
        })
        .strict()
        .parse(args);
      const scenario = {
        ...state,
        profile: {
          ...state.profile,
          monthlyEssentials:
            input.monthlyEssentials ?? state.profile.monthlyEssentials,
        },
      };
      return {
        plan: incomeRecommendation(
          db,
          userId,
          scenario,
          input.amount,
          input.days,
        ).plan,
      };
    }
    if (!names.includes(name as (typeof names)[number]))
      throw new Error("UNAPPROVED_TOOL");
    if (name === "monthly_summary") {
      const { month } = z
        .object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) })
        .strict()
        .parse(args);
      const { transactions: _, ...summary } = monthlySummary(db, userId, month);
      return summary;
    }
    if (name === "simulate_purchase") {
      const { amount } = z
        .object({ amount: z.number().int().min(1).max(MAX_MONEY) })
        .strict()
        .parse(args);
      const essentialFundingShortfall = planContext(
        db,
        userId,
        state,
        0,
        state.profile.horizonDays,
      ).plan.shortfall;
      const availableForPurchase = Math.max(
        0,
        state.balances.flexible -
          essentialFundingShortfall -
          (state.uncovered ?? 0),
      );
      return {
        readOnly: true,
        currency: "IDR",
        cost: amount,
        availableFlexible: state.balances.flexible,
        flexibleAfter: state.balances.flexible - amount,
        essentialFundingShortfall,
        availableForPurchase,
        coveredByFlexible: availableForPurchase >= amount,
        shortfall: Math.max(0, amount - availableForPurchase),
        reservesAutomaticallyUsed: false,
        assumption:
          "Recorded discretionary funds only; no guarantee of affordability.",
      };
    }
    z.object({}).strict().parse(args);
    if (name === "financial_summary")
      return {
        balances: state.balances,
        monthlyEssentials: state.profile.monthlyEssentials,
        recordedOnly: true,
      };
    if (name === "upcoming_bills")
      return bills(db, userId, addDays(today(), -365), addDays(today(), 30))
        .filter((b) => b.remaining > 0)
        .map((b) => ({
          category: b.category,
          dueDate: b.dueDate,
          amount: b.amount,
          paid: b.paid,
          reserved: b.reserved,
          remaining: b.remaining,
          unfunded: b.unfunded,
          fundingStatus: b.fundingStatus,
          paymentStatus: b.paymentStatus,
        }));
    if (name === "emergency_progress")
      return {
        saved: state.balances.emergency,
        target: state.profile.monthlyEssentials * state.profile.emergencyMonths,
      };
    if (name === "goal_progress")
      return state.goals
        .filter((g) => g.status !== "deleted")
        .map((g) => ({
          target: g.target,
          saved: g.saved,
          deadline: g.deadline,
          priority: g.priority,
        }));
    if (name === "verified_plan") {
      const { plan, context } = planContext(
        db,
        userId,
        state,
        0,
        state.profile.horizonDays,
      );
      return {
        plan: { ...plan, goals: plan.goals.map((g) => ({ amount: g.amount })) },
        context: {
          start: context.start,
          end: context.end,
          outstandingBills: context.outstandingBills,
          unfundedBills: context.unfundedBills,
        },
        hypotheticalIncome: 0,
        newAllocationsConfirmed: false,
      };
    }
    const learning = learningContext(db, userId, state);
    const lessonIds = learning.suggestions
      .filter((item) => !item.review && item.id !== COURSE_ID)
      .map((item) => item.id);
    const course = learning.suggestions.find((item) => item.id === COURSE_ID);
    return {
      recommended: lessonIds,
      suggestions: learning.suggestions.map((item) => ({
        id: item.id,
        reason: item.reason,
        review: item.review,
      })),
      course: course
        ? {
            id: COURSE_ID,
            title: courseCopy(locale).title,
            reason: course.reason,
            href: coursePath(),
            review: course.review,
          }
        : null,
      lessons: getEducationCatalog(locale)
        .filter((lesson) => lessonIds.slice(0, 3).includes(lesson.id))
        .map((lesson) => ({
          id: lesson.id,
          title: lesson.title,
          body: lesson.body,
          sources: educationSources
            .filter(
              (source) =>
                lesson.sources.some((id) => id === source.id) &&
                source.status === "verified",
            )
            .map((source) => ({
              institution: source.institution,
              title: source.title,
              url: source.url,
            })),
        })),
    };
  };
}
