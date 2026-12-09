export type FinancialInsight = {
  kind:
    | "unfunded"
    | "negative"
    | "essentials"
    | "emergency"
    | "spending"
    | "goal"
    | "irregular"
    | "positive";
  amount?: number;
  action:
    | "/bills"
    | "/transactions"
    | "/settings"
    | "/plan"
    | "/analytics"
    | "/goals";
};
