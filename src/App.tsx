import {
  useEffect,
  useRef,
  useState,
  useId,
  Children,
  isValidElement,
  cloneElement,
  type ReactElement,
  type ReactNode,
  type FormEvent,
} from "react";
import {
  LayoutDashboard,
  Wallet,
  Target,
  BookOpen,
  Sparkles,
  Settings,
  Plus,
  LogOut,
  ShieldCheck,
  ChevronRight,
  Check,
  CircleHelp,
  WifiOff,
  Download,
  Sprout,
  X,
  Minus,
  Menu,
} from "lucide-react";
import {
  allocate,
  explain,
  financialText,
  type Snapshot,
  type Profile,
  type Allocation,
  type Goal,
} from "../shared/finance";
import { getLessons } from "../shared/lessons";
import { api, ApiError } from "./api";
import { t, getLocale, useLocale, setLocale, hasTranslation } from "./i18n";
import { formatDate, formatMoney, type Locale } from "../shared/locale";
import { Logo as Brand } from "./components/Logo";
import { LanguageSwitcher } from "./components/LanguageSwitcher";
import { TransactionsV2 } from "./components/TransactionsV2";
import { AccountRecovery } from "./components/AccountRecovery";
import { EducationV2 } from "./components/EducationV2";
import { BillsV2 } from "./components/BillsV2";
import { today } from "../shared/dates";
import { NaturalEntry } from "./components/NaturalEntry";
type EventRecord = {
  id: string;
  kind: string;
  created_at: string;
  payload: any;
};
type State = Snapshot & {
  onboarded: boolean;
  revision: number;
  completedLessons: string[];
  events: EventRecord[];
  aiAvailable: boolean;
  locale: Locale;
  accountId: string;
  safeToSpend: number;
  essentialFundingShortfall: number;
};
type Page =
  | "overview"
  | "income"
  | "goals"
  | "learn"
  | "copilot"
  | "settings"
  | "spending"
  | "simulation";
// Page identifiers remain stable and are independent of display language.
const nav = () =>
  [
    { id: "overview", label: t("ui.home"), icon: LayoutDashboard },
    { id: "income", label: t("ui.financial_plan"), icon: Wallet },
    { id: "goals", label: t("ui.financial_goals"), icon: Target },
    { id: "learn", label: t("ui.learn"), icon: BookOpen },
    { id: "copilot", label: t("ui.ai_assistant"), icon: Sparkles },
    { id: "simulation", label: t("simulation.title"), icon: CircleHelp },
  ] as const;
const colors = {
  essentials: "#315d4a",
  emergency: "#82a589",
  goals: "#efb37c",
  flexible: "#a9b8cb",
};
const date = (s: string) => formatDate(s, getLocale());
const rupiah = (value: number) => formatMoney(value, getLocale());
const errorText = (e: unknown) =>
  e instanceof ApiError ? e.code : "INTERNAL_SERVER_ERROR";
// Keep the same operation ID after a lost response, but allow a changed form to be a new operation.
function useCommand() {
  const pending = useRef<{ signature: string; id: string } | null>(null);
  return {
    id(payload: unknown) {
      const signature = JSON.stringify(payload);
      if (pending.current?.signature !== signature)
        pending.current = { signature, id: crypto.randomUUID() };
      return pending.current.id;
    },
    reset() {
      pending.current = null;
    },
  };
}
function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  const hintId = useId();
  const controls = Children.map(children, (child) =>
    isValidElement(child) &&
    typeof child.type === "string" &&
    ["input", "select", "textarea"].includes(child.type)
      ? cloneElement(child as ReactElement<Record<string, unknown>>, {
          "aria-label": label,
          "aria-describedby": hint ? hintId : undefined,
        })
      : child,
  );
  return (
    <label className="field">
      <span>{label}</span>
      {controls}
      {hint && <small id={hintId}>{hint}</small>}
    </label>
  );
}
function Money({
  name,
  defaultValue = 0,
  label,
  required = true,
}: {
  name: string;
  defaultValue?: number;
  label: string;
  required?: boolean;
}) {
  return (
    <Field label={label}>
      <div className="money-input">
        <span>{t("common.currency")}</span>
        <input
          aria-label={label}
          name={name}
          type="number"
          inputMode="numeric"
          step="1"
          min="0"
          max="1000000000000"
          defaultValue={defaultValue || ""}
          required={required}
        />
      </div>
    </Field>
  );
}
function Notice({
  children,
  good = false,
}: {
  children: ReactNode;
  good?: boolean;
}) {
  return (
    <div
      className={`notice ${good ? "good" : ""}`}
      role={good ? "status" : "alert"}
    >
      {typeof children === "string" && hasTranslation(children)
        ? t(children)
        : children}
    </div>
  );
}
function AllocationView({ plan }: { plan: Allocation }) {
  const sumGoals = plan.goals.reduce((s, g) => s + g.amount, 0);
  const rows = [
    [t("ui.essential_expenses"), plan.essentials, colors.essentials],
    [t("ui.emergency_fund"), plan.emergency, colors.emergency],
    [t("ui.financial_goals"), sumGoals, colors.goals],
    [t("ui.flexible_spending"), plan.flexible, colors.flexible],
  ] as const;
  return (
    <>
      <div className="allocation-bar" aria-label={t("ui.income_allocation")}>
        {rows.map(([label, n, color]) => (
          <span
            key={label}
            title={`${label}: ${rupiah(n)}`}
            style={{
              width: `${plan.total ? (n / plan.total) * 100 : 0}%`,
              background: color,
            }}
          />
        ))}
      </div>
      <div className="allocation-rows">
        {rows.map(([label, n, color]) => (
          <div key={label}>
            <span>
              <i style={{ background: color }} />
              {label}
            </span>
            <strong>{rupiah(n)}</strong>
          </div>
        ))}
      </div>
      {plan.shortfall > 0 && (
        <Notice>
          {t("ui.funding_shortfall")} {rupiah(plan.shortfall)}
          {t("ui.savings_and_goals_wait_until_essentials_are")}
        </Notice>
      )}
    </>
  );
}
function Example({ close, state }: { close: () => void; state?: State }) {
  const [scenario, setScenario] = useState({
    amount: 5_000_000,
    monthlyEssentials: state?.profile.monthlyEssentials ?? 2_400_000,
    emergency: state?.balances.emergency ?? 2_400_000,
    days: state?.profile.horizonDays ?? 30,
  });
  const [result, setResult] = useState<Allocation | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const example: Snapshot = {
    profile: {
      name: t("simulation.example"),
      incomeType: "irregular",
      monthlyEssentials: scenario.monthlyEssentials,
      emergencyMonths: 3,
      horizonDays: 30,
    },
    balances: { essentials: 0, emergency: scenario.emergency, flexible: 0 },
    goals: [
      {
        id: "example",
        name: t("simulation.equipment"),
        target: 4_000_000,
        saved: 0,
        deadline: "2027-12-31",
        priority: 1,
      },
    ],
  };
  const plan =
    result ?? allocate(state ?? example, scenario.amount, scenario.days);
  async function simulate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    const values = {
      amount: Number(f.get("simulationAmount")),
      monthlyEssentials: Number(f.get("simulationEssentials")),
      emergency: Number(f.get("simulationReserve")),
      days: Number(f.get("simulationDays")),
    };
    try {
      if (state) {
        const response = await api("/simulations", {
          amount: values.amount,
          monthlyEssentials: values.monthlyEssentials,
          days: values.days,
        });
        setResult(response.plan);
      } else {
        allocate(
          {
            ...example,
            profile: {
              ...example.profile,
              monthlyEssentials: values.monthlyEssentials,
            },
            balances: { ...example.balances, emergency: values.emergency },
          },
          values.amount,
          values.days,
        );
        setScenario(values);
        setResult(null);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="example panel">
      <div className="section-title">
        <h2>
          {state ? t("simulation.title") : t("ui.demo_mode_illustrative_data")}
        </h2>
        <button
          className="icon-button"
          onClick={close}
          aria-label={t("ui.close_simulation")}
        >
          <X />
        </button>
      </div>
      <p>{t("simulation.disclaimer")}</p>
      <form onSubmit={simulate}>
        <div className="form-grid">
          <Money
            name="simulationAmount"
            defaultValue={scenario.amount}
            label={t("simulation.amount")}
          />
          <Money
            name="simulationEssentials"
            defaultValue={scenario.monthlyEssentials}
            label={t("simulation.essentials")}
          />
          {!state && (
            <Money
              name="simulationReserve"
              defaultValue={scenario.emergency}
              label={t("simulation.reserve")}
              required={false}
            />
          )}
          <Field label={t("simulation.days")}>
            <input
              type="number"
              name="simulationDays"
              defaultValue={scenario.days}
              min="1"
              max="365"
              step="1"
              required
            />
          </Field>
        </div>
        <button
          className="button secondary"
          disabled={busy || (!!state && !navigator.onLine)}
        >
          {busy ? t("ui.calculating") : t("simulation.update")}
        </button>
        {error && <Notice>{error}</Notice>}
      </form>
      <AllocationView plan={plan} />
      <p className="muted">{explain(plan, getLocale())}</p>
    </section>
  );
}
function Auth({
  onSuccess,
  offline,
  initialLogin = false,
  serverBlocked = false,
}: {
  onSuccess: () => Promise<void>;
  offline: boolean;
  initialLogin?: boolean;
  serverBlocked?: boolean;
}) {
  const [register, setRegister] = useState(!initialLogin),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [example, setExample] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = new FormData(e.currentTarget);
    try {
      const response = await api(`/auth/${register ? "register" : "login"}`, {
        email: data.get("email"),
        password: data.get("password"),
        ...(register ? { name: data.get("name"), locale: getLocale() } : {}),
      });
      if (response.requiresVerification) {
        setError("EMAIL_NOT_VERIFIED");
        return;
      }
      await onSuccess();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-layout">
      <section className="auth-story">
        <Brand />
        <div className="auth-copy">
          <h1>
            {t("ui.check_your_finances")}
            <br />
            {t("ui.build_your")}
            <br /> <em>{t("ui.future")}</em>
          </h1>
          <p>{t("ui.give_every_rupiah_a_purpose_from_todays")}</p>
          <div className="journey">
            <div>
              <ShieldCheck />
              <span>{t("ui.essentials_first")}</span>
            </div>
            <div>
              <Sprout />
              <span>{t("ui.build_resilience")}</span>
            </div>
            <div>
              <Target />
              <span>{t("ui.fund_your_goals")}</span>
            </div>
          </div>
          <button
            className="text-button light"
            onClick={() => setExample(!example)}
          >
            {t("ui.explore_a_sample_plan")}
            <ChevronRight size={18} />
          </button>
        </div>
        <p className="auth-foot">{t("ui.built_for_a_life_that_does_not")}</p>
      </section>
      <section className="auth-form-wrap">
        <div className="auth-language">
          <LanguageSwitcher />
        </div>
        <div className="auth-form">
          <span className="small-logo">
            <Sprout />
            {t("ui.financial_check_your_adaptive_financial_copilot")}
          </span>
          <h2>
            {register ? t("ui.start_where_you_are") : t("ui.welcome_back")}
          </h2>
          <p className="muted">
            {register
              ? t("ui.you_do_not_need_a_lot_to")
              : t("ui.sign_in_to_continue_your_financial_plan")}
          </p>
          {offline && (
            <Notice>{t("ui.you_are_offline_reconnect_to_sign_in")}</Notice>
          )}
          <form onSubmit={submit}>
            {register && (
              <Field label={t("ui.preferred_name")}>
                <input
                  name="name"
                  autoComplete="given-name"
                  maxLength={60}
                  required
                />
              </Field>
            )}
            <Field label={t("ui.email")}>
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
              />
            </Field>
            <Field
              label={t("ui.password")}
              hint={t("ui.at_least_10_characters_use_a_unique")}
            >
              <input
                name="password"
                type="password"
                minLength={10}
                maxLength={128}
                autoComplete={register ? "new-password" : "current-password"}
                required
              />
            </Field>
            {error && <Notice>{error}</Notice>}
            <button
              className="button primary full"
              disabled={busy || offline || serverBlocked}
            >
              {busy
                ? t("ui.processing")
                : register
                  ? t("ui.create_account_begin")
                  : t("ui.sign_in")}
            </button>
          </form>
          <p className="auth-switch">
            {register
              ? t("ui.already_have_an_account")
              : t("ui.new_to_fincheck")}{" "}
            <button
              className="text-button auth-toggle"
              onClick={() => {
                setRegister(!register);
                setError("");
              }}
            >
              {register ? t("ui.sign_in") : t("ui.create_account")}
            </button>
          </p>
          <AccountRecovery />
          <div className="privacy-note">
            <ShieldCheck size={18} />
            <span>{t("ui.your_records_are_isolated_from_other_users")}</span>
          </div>
        </div>
        {example && <Example close={() => setExample(false)} />}
      </section>
    </main>
  );
}
function ProfileForm({
  state,
  onSaved,
  onboard = false,
  disabled,
}: {
  state: State;
  onSaved: () => Promise<void>;
  onboard?: boolean;
  disabled: boolean;
}) {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const f = new FormData(e.currentTarget);
    const profile: Profile = {
      name: String(f.get("name")),
      incomeType: f.get("incomeType") as Profile["incomeType"],
      monthlyEssentials: Number(f.get("monthlyEssentials")),
      emergencyMonths: Number(f.get("emergencyMonths")),
      horizonDays: Number(f.get("horizonDays")),
    };
    try {
      await api("/profile", {
        profile,
        revision: state.revision,
        commandId: crypto.randomUUID(),
        ...(onboard
          ? { initialEmergency: Number(f.get("initialEmergency")) }
          : {}),
      });
      await onSaved();
      setMessage("ui.preferences_saved_your_next_plan_will_use");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="profile-form">
      <div className="form-grid">
        <Field label={t("ui.preferred_name")}>
          <input
            name="name"
            defaultValue={state.profile.name}
            maxLength={60}
            required
          />
        </Field>
        <Field label={t("ui.income_pattern")}>
          <select name="incomeType" defaultValue={state.profile.incomeType}>
            <option value="irregular">
              {t("ui.irregular_freelance_business")}
            </option>
            <option value="monthly">{t("ui.monthly_salary")}</option>
          </select>
        </Field>
        <Money
          name="monthlyEssentials"
          label={t("ui.monthly_essential_expenses")}
          defaultValue={state.profile.monthlyEssentials}
        />
        <Field
          label={t("ui.emergency_fund_target")}
          hint={t("ui.consider_your_dependants_and_income_stability")}
        >
          <select
            name="emergencyMonths"
            defaultValue={state.profile.emergencyMonths}
          >
            {[1, 2, 3, 4, 5, 6, 9, 12].map((n) => (
              <option key={n} value={n}>
                {t("planning.coverage", { count: n })}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label={t("ui.how_many_days_should_income_usually_cover")}
          hint={t("ui.you_can_change_this_for_each_income")}
        >
          <input
            type="number"
            name="horizonDays"
            min="1"
            max="365"
            defaultValue={state.profile.horizonDays}
            required
          />
        </Field>
        {onboard && (
          <Money
            name="initialEmergency"
            label={t("ui.existing_emergency_savings")}
            defaultValue={0}
            required={false}
          />
        )}
      </div>
      <div className="helper">
        <CircleHelp size={20} />
        <p>{t("ui.essentials_include_food_housing_transport_bills_minimum")}</p>
      </div>
      {error && <Notice>{error}</Notice>}
      {message && <Notice good>{message}</Notice>}
      <button className="button primary" disabled={busy || disabled}>
        {busy
          ? t("ui.saving")
          : onboard
            ? t("ui.save_open_dashboard")
            : t("ui.save_changes")}
      </button>
    </form>
  );
}
function Income({
  state,
  refresh,
  offline,
}: {
  state: State;
  refresh: () => Promise<void>;
  offline: boolean;
}) {
  const [preview, setPreview] = useState<{
      plan: Allocation;
      explanation: string;
      revision: number;
    } | null>(null),
    [input, setInput] = useState<{
      amount: number;
      days: number;
      source: string;
      transactionDate: string;
      category: string;
    } | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState(""),
    [commandId, setCommandId] = useState("");
  async function calculate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const values = {
      amount: Number(f.get("amount")),
      days: Number(f.get("days")),
      source: String(f.get("source")),
      transactionDate: String(f.get("transactionDate")),
      category: String(f.get("category")),
    };
    setError("");
    setSuccess("");
    setBusy(true);
    try {
      const result = await api("/income/preview", values);
      setPreview(result);
      setInput(values);
      setCommandId(crypto.randomUUID());
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function confirm() {
    if (!preview || !input) return;
    setBusy(true);
    setError("");
    try {
      await api("/income/confirm", {
        ...input,
        revision: preview.revision,
        commandId,
      });
      await refresh();
      setPreview(null);
      setSuccess("ui.income_recorded_the_allocation_has_been_added");
    } catch (e) {
      setError(errorText(e));
      if (e instanceof ApiError && e.status === 409) {
        setPreview(null);
        await refresh();
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="work-grid">
      <section className="panel">
        <h2>{t("ui.new_income_an_adapted_plan")}</h2>
        <p className="muted">{t("ui.decide_how_long_this_income_needs_to")}</p>
        <form
          onSubmit={calculate}
          onChange={() => {
            setPreview(null);
            setSuccess("");
          }}
        >
          <Field label={t("v2.date")}>
            <input
              name="transactionDate"
              type="date"
              max={today()}
              defaultValue={today()}
              required
            />
          </Field>
          <Field label={t("v2.category")}>
            <select name="category" defaultValue="income">
              {[
                "income",
                "salary",
                "freelance",
                "business",
                "gift",
                "other",
              ].map((k) => (
                <option key={k} value={k}>
                  {t(`v2.${k}`)}
                </option>
              ))}
            </select>
          </Field>
          <Money name="amount" label={t("ui.income_amount")} />
          <Field label={t("ui.income_source")}>
            <input
              name="source"
              placeholder={t(
                "ui.for_example_salary_freelance_project_business_income",
              )}
              maxLength={80}
              required
            />
          </Field>
          <Field
            label={t("ui.how_many_days_should_this_cover")}
            hint={t("ui.estimated_essentials_monthly_essentials_30_days")}
          >
            <input
              name="days"
              type="number"
              min="1"
              max="365"
              defaultValue={state.profile.horizonDays}
              required
            />
          </Field>
          <button className="button primary full" disabled={busy || offline}>
            {busy ? t("ui.calculating") : t("ui.preview_allocation")}
          </button>
        </form>
        {error && <Notice>{error}</Notice>}
        {success && <Notice good>{success}</Notice>}
      </section>
      <section className="panel preview">
        <div className="section-title">
          <h2>{t("ui.financial_plan")}</h2>
          <ShieldCheck size={20} />
        </div>
        {preview ? (
          <>
            <p className="large-money">{rupiah(preview.plan.total)}</p>
            <p className="muted">
              {t("planning.horizon", { count: preview.plan.days })}
            </p>
            <AllocationView plan={preview.plan} />
            <p className="explanation">{explain(preview.plan, getLocale())}</p>
            <button
              className="button primary full"
              disabled={busy || offline}
              onClick={confirm}
            >
              {busy ? t("ui.saving") : t("ui.confirm_record_income")}
            </button>
            <p className="fine">
              {t("ui.this_records_an_allocation_only_it_does")}
            </p>
          </>
        ) : (
          <div className="empty">
            <Wallet size={42} />
            <h3>{t("ui.start_with_your_income")}</h3>
            <p>{t("ui.enter_income_to_preview_an_allocation_based")}</p>
          </div>
        )}
      </section>
    </div>
  );
}
function Overview({ state, go }: { state: State; go: (p: Page) => void }) {
  const latest = state.events.find((e) => e.kind === "income");
  const total =
    Object.values(state.balances).reduce((s, n) => s + n, 0) +
    state.goals.reduce((s, g) => s + g.saved, 0);
  const target =
    state.profile.monthlyEssentials * state.profile.emergencyMonths;
  const coverage = state.profile.monthlyEssentials
    ? state.balances.emergency / state.profile.monthlyEssentials
    : 0;
  const [example, setExample] = useState(false);
  return (
    <>
      <div className="overview-grid">
        <section className="balance-surface">
          <div className="section-title">
            <h2>{t("ui.your_financial_overview")}</h2>
            <span className="tag">{t("ui.manual_records")}</span>
          </div>
          <p className="muted">{t("ui.total_recorded_balance")}</p>
          <strong className="balance-total">{rupiah(total)}</strong>
          <div className="balance-divider" />
          <div className="balance-bottom">
            <div>
              <span>{t("ui.essential_expenses")}</span>
              <strong>{rupiah(state.balances.essentials)}</strong>
            </div>
            <div>
              <span>{t("v2.safeToSpend")}</span>
              <strong>{rupiah(state.safeToSpend)}</strong>
            </div>
          </div>
          <button className="button peach" onClick={() => go("income")}>
            <Plus size={18} />
            {t("ui.record_income")}
          </button>
        </section>
        <section className="reserve-surface">
          <ShieldCheck size={29} />
          <h2>
            {t("ui.a_little_at_a_time")}
            <br /> {t("ui.better_prepared_for_life")}
          </h2>
          <div className="reserve-amount">
            {rupiah(state.balances.emergency)}
          </div>
          <p>
            {t("ui.emergency_savings_toward")}
            {rupiah(target)}
          </p>
          <progress
            value={target ? Math.min(state.balances.emergency, target) : 0}
            max={target || 1}
          />
          <div className="reserve-caption">
            <span>
              {t("planning.coverage", {
                count: Math.round(coverage * 10) / 10,
              })}
            </span>
            <span>
              {t("planning.target", { count: state.profile.emergencyMonths })}
            </span>
          </div>
          {target === 0 && (
            <p>{t("ui.set_your_monthly_essentials_to_calculate_your")}</p>
          )}
        </section>
      </div>
      <div className="section-title below">
        <h2>{t("ui.your_next_small_step")}</h2>
        <button className="text-button" onClick={() => go("copilot")}>
          {t("ui.ask_the_ai_assistant")}
          <Sparkles size={16} />
        </button>
      </div>
      <section className="next-step">
        <span className="step-icon">{latest ? <Sprout /> : <Wallet />}</span>
        <div>
          <h3>
            {latest
              ? t("ui.keep_your_records_in_step_with_real")
              : t("ui.make_room_for_your_next_income")}
          </h3>
          <p>
            {latest
              ? t("ui.record_spending_so_your_next_plan_starts")
              : t("ui.record_the_money_you_received_cover_essentials")}
          </p>
        </div>
        <button
          className="button secondary"
          onClick={() => go(latest ? "spending" : "income")}
        >
          {latest ? t("ui.record_expense") : t("ui.create_a_plan")}
        </button>
      </section>
      <div className="work-grid below">
        <section className="panel">
          <div className="section-title">
            <h2>{t("ui.latest_allocation")}</h2>
            {latest && <span className="muted">{date(latest.created_at)}</span>}
          </div>
          {latest ? (
            <>
              <p className="muted">
                {latest.payload.source} ·{" "}
                {t("planning.horizon", { count: latest.payload.plan.days })}
              </p>
              <p className="fine">{t("v2.historicalPlan")}</p>
              <AllocationView plan={latest.payload.plan} />
              <p className="fine">
                {t("ui.allocation_at_the_time_income_was_recorded")}
              </p>
            </>
          ) : (
            <div className="empty compact">
              <Wallet />
              <h3>{t("ui.no_income_recorded_yet")}</h3>
              <p>{t("ui.your_first_plan_will_appear_here")}</p>
              <button
                className="text-button"
                onClick={() => setExample(!example)}
              >
                {t("ui.explore_the_demo_simulation")}
              </button>
            </div>
          )}
        </section>
        <section className="panel">
          <div className="section-title">
            <h2>{t("ui.goals_that_matter")}</h2>
            <button
              className="icon-button"
              aria-label={t("ui.open_financial_goals")}
              onClick={() => go("goals")}
            >
              <ChevronRight />
            </button>
          </div>
          {state.goals.length ? (
            state.goals.slice(0, 3).map((g) => (
              <div className="goal-mini" key={g.id}>
                <div>
                  <strong>{g.name}</strong>
                  <span>
                    {Math.min(100, Math.floor((g.saved / g.target) * 100))}%
                  </span>
                </div>
                <progress value={Math.min(g.saved, g.target)} max={g.target} />
                <small>
                  {rupiah(g.saved)}
                  {t("ui.of")}
                  {rupiah(g.target)}
                </small>
              </div>
            ))
          ) : (
            <div className="empty compact">
              <Target />
              <h3>{t("ui.every_meaningful_goal_deserves_a_plan")}</h3>
              <p>{t("ui.from_work_equipment_to_education_costs_start")}</p>
              <button className="button secondary" onClick={() => go("goals")}>
                {t("ui.add_goal")}
              </button>
            </div>
          )}
        </section>
      </div>
      {example && <Example close={() => setExample(false)} />}
      <section className="learning-banner">
        <BookOpen />
        <div>
          <h3>{t("ui.more_understanding_more_confidence")}</h3>
          <p>
            {state.balances.emergency < state.profile.monthlyEssentials
              ? t("education.recommendBuffer")
              : t("education.recommendIrregular")}
          </p>
        </div>
        <button className="text-button" onClick={() => go("learn")}>
          {t("ui.start_learning")}
          <ChevronRight size={18} />
        </button>
      </section>
    </>
  );
}
function Goals({
  state,
  refresh,
  offline,
}: {
  state: State;
  refresh: () => Promise<void>;
  offline: boolean;
}) {
  const command = useCommand();
  const [show, setShow] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [editing, setEditing] = useState<Goal | null>(null);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api(editing ? "/goals/update" : "/goals", {
        ...(editing ? { id: editing.id, revision: state.revision } : {}),
        name: f.get("name"),
        target: Number(f.get("target")),
        deadline: f.get("deadline"),
        priority: Number(f.get("priority")),
        commandId: command.id([...f.entries()]),
      });
      await refresh();
      command.reset();
      setShow(false);
      setEditing(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const latest = state.events.find((e) => e.kind === "income");
  return (
    <>
      <section className="section-title">
        <p className="muted">
          {t("ui.goals_receive_funding_after_essentials_and_the")}
        </p>
        <button
          className="button primary"
          onClick={() => {
            setEditing(null);
            setShow(!show);
          }}
        >
          <Plus size={18} />
          {show ? t("ui.close_form") : t("ui.add_goal")}
        </button>
      </section>
      {show && (
        <section className="panel below">
          <h2>
            {editing ? t("goals.edit") : t("ui.what_would_you_like_to_achieve")}
          </h2>
          <form onSubmit={submit} key={editing?.id ?? "new"}>
            <div className="form-grid">
              <Field label={t("ui.goal_name")}>
                <input
                  name="name"
                  defaultValue={editing?.name ?? ""}
                  placeholder={t("ui.for_example_a_laptop_for_work")}
                  required
                  maxLength={80}
                />
              </Field>
              <Money
                name="target"
                label={t("ui.target_amount")}
                defaultValue={editing?.target ?? 0}
              />
              <Field label={t("ui.target_date")}>
                <input
                  name="deadline"
                  defaultValue={editing?.deadline ?? ""}
                  type="date"
                  min={
                    editing ? undefined : new Date().toISOString().slice(0, 10)
                  }
                  required
                />
              </Field>
              <Field label={t("ui.priority")}>
                <select name="priority" defaultValue={editing?.priority ?? 1}>
                  <option value="1">{t("ui.high")}</option>
                  <option value="2">{t("ui.medium")}</option>
                  <option value="3">{t("ui.low")}</option>
                </select>
              </Field>
            </div>
            {error && <Notice>{error}</Notice>}
            <button className="button primary" disabled={busy || offline}>
              {busy ? t("ui.saving") : t("ui.save_goal")}
            </button>
          </form>
        </section>
      )}
      {state.goals.length ? (
        <div className="goal-grid below">
          {state.goals.map((g) => {
            const months = Math.max(
              1,
              (Date.parse(g.deadline) - Date.now()) / (30 * 86400000),
            );
            const needed = Math.ceil(Math.max(0, g.target - g.saved) / months);
            const last = latest?.payload.plan;
            const contribution =
              last?.goals.find((x: any) => x.id === g.id)?.amount ?? 0;
            const pace = last ? Math.floor((contribution / last.days) * 30) : 0;
            return (
              <section className="panel goal-detail" key={g.id}>
                <div className="section-title">
                  <Target />
                  <span className="tag">
                    {t("ui.priority")}{" "}
                    {
                      ["", t("ui.high"), t("ui.medium"), t("ui.low")][
                        g.priority
                      ]
                    }
                  </span>
                </div>
                <h2>{g.name}</h2>
                <button
                  className="text-button"
                  onClick={() => {
                    setEditing(g);
                    setShow(true);
                    setError("");
                    window.scrollTo({ top: 0 });
                  }}
                >
                  {t("goals.edit")}
                </button>
                <p className="large-money">{rupiah(g.saved)}</p>
                <p className="muted">
                  {t("ui.of")}
                  {rupiah(g.target)}
                </p>
                <progress value={Math.min(g.saved, g.target)} max={g.target} />
                <div className="goal-date">
                  <span>
                    {t("ui.target")}
                    {date(g.deadline)}
                  </span>
                  <strong>
                    {Math.min(100, Math.floor((g.saved / g.target) * 100))}%
                  </strong>
                </div>
                <p className="goal-note">
                  {g.saved >= g.target
                    ? t("ui.target_reached_record_a_withdrawal_when_you")
                    : t("goals.need", { amount: rupiah(needed) })}
                </p>
                {g.saved < g.target && (
                  <p className="fine">
                    {latest
                      ? t("goals.pace", {
                          amount: rupiah(pace),
                          status:
                            pace >= needed
                              ? t("ui.enough_at_that_pace")
                              : t("ui.below_the_pace_needed_for_this_deadline"),
                        })
                      : t(
                          "ui.record_income_before_assessing_your_funding_capacity",
                        )}
                  </p>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <section className="panel below empty">
          <Target size={42} />
          <h2>{t("ui.start_with_one_thing_that_matters")}</h2>
          <p>{t("ui.add_a_goal_and_a_target_date")}</p>
        </section>
      )}
      <p className="fine below">
        {t("ui.goals_are_ordered_by_priority_then_deadline")}
      </p>
    </>
  );
}
function Spending({
  state,
  refresh,
  offline,
}: {
  state: State;
  refresh: () => Promise<void>;
  offline: boolean;
}) {
  const command = useCommand();
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const envelope = String(f.get("envelope"));
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api("/movements", {
        envelope: envelope.startsWith("goal:") ? "goal" : envelope,
        ...(envelope.startsWith("goal:") ? { goalId: envelope.slice(5) } : {}),
        amount: Number(f.get("amount")),
        note: f.get("note"),
        transactionDate: f.get("transactionDate"),
        category: f.get("category"),
        commandId: command.id([...f.entries()]),
      });
      await refresh();
      command.reset();
      form.reset();
      setMessage("ui.expense_recorded_your_envelope_balance_has_been");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="work-grid">
      <section className="panel">
        <h2>{t("ui.record_an_expense_or_withdrawal")}</h2>
        <p className="muted">
          {t("ui.record_actual_spending_or_withdrawals_this_reduces")}
        </p>
        <form onSubmit={submit}>
          <Field label={t("ui.use_funds_from")}>
            <select name="envelope">
              <option value="essentials">
                {t("ui.essential_expenses_2")}
                {rupiah(state.balances.essentials)}
              </option>
              <option value="flexible">
                {t("ui.flexible_spending_2")}
                {rupiah(state.balances.flexible)}
              </option>
              <option value="emergency">
                {t("ui.emergency_fund_2")}
                {rupiah(state.balances.emergency)}
              </option>
              {state.goals.map((g) => (
                <option key={g.id} value={`goal:${g.id}`}>
                  {g.name} · {rupiah(g.saved)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("v2.date")}>
            <input
              name="transactionDate"
              type="date"
              max={today()}
              defaultValue={today()}
              required
            />
          </Field>
          <Field label={t("v2.category")}>
            <select name="category">
              {[
                "food",
                "rent",
                "transport",
                "utilities",
                "education",
                "debt",
                "family",
                "subscription",
                "other",
              ].map((k) => (
                <option key={k} value={k}>
                  {t(`v2.${k}`)}
                </option>
              ))}
            </select>
          </Field>
          <Money name="amount" label={t("ui.expense_amount")} />
          <Field label={t("ui.purpose")}>
            <input
              name="note"
              placeholder={t("ui.for_example_weekly_groceries")}
              required
              maxLength={160}
            />
          </Field>
          {error && <Notice>{error}</Notice>}
          {message && <Notice good>{message}</Notice>}
          <button className="button primary" disabled={busy || offline}>
            {busy ? t("ui.recording") : t("ui.record_expense")}
          </button>
        </form>
      </section>
    </div>
  );
}
function VerifiedResult({
  value,
  onLesson,
}: {
  value: any;
  onLesson?: (id: string) => void;
}) {
  if (Array.isArray(value))
    return (
      <>
        {value.map((item, index) => (
          <VerifiedResult key={index} value={item} onLesson={onLesson} />
        ))}
      </>
    );
  if (!value || typeof value !== "object") return null;
  return (
    <>
      <dl>
        {Object.entries(value)
          .filter(([, v]) => typeof v === "number" || typeof v === "boolean")
          .map(([k, v]) => (
            <div key={k}>
              <dt>
                {hasTranslation(`v2.${k}`)
                  ? t(`v2.${k}`)
                  : t("v2.verifiedMetric")}
              </dt>
              <dd>
                {typeof v === "number"
                  ? rupiah(v)
                  : v
                    ? t("v2.yes")
                    : t("v2.no")}
              </dd>
            </div>
          ))}
      </dl>
      {value.balances && <VerifiedResult value={value.balances} />}
      {value.lessons && (
        <div>
          {value.lessons.map((lesson: any) => (
            <button
              className="text-button below"
              key={lesson.id}
              onClick={() => onLesson?.(lesson.id)}
            >
              {lesson.title}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
function Copilot({
  state,
  offline,
  onLesson,
}: {
  state: State;
  offline: boolean;
  onLesson: (id: string) => void;
}) {
  const [consent, setConsent] = useState(false),
    [question, setQuestion] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [messages, setMessages] = useState<
      {
        question: string;
        answer: string;
        mode: string;
        notice: string;
        explanationOmitted?: boolean;
        noticeKey?: "localNotice" | "unavailableNotice" | "aiNotice";
        plan?: Allocation;
        simulation?: Allocation;
        verified?: { tool: string; result: any };
      }[]
    >([]);
  async function ask(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api("/copilot", {
        question,
        consent,
        locale: getLocale(),
      });
      setMessages((m) => [...m, { question, ...result }]);
      setQuestion("");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="copilot-layout">
      <section className="panel copilot-main">
        <div className="section-title">
          <h2>
            <Sparkles size={23} />
            {t("ui.financial_clarity_starts_with_a_question")}
          </h2>
          <span className="tag">
            {state.aiAvailable
              ? t("ui.qwen_available")
              : t("ui.local_explanation_mode")}
          </span>
        </div>
        <p className="muted">
          {t("ui.understand_the_reasoning_behind_your_plan_amounts")}
        </p>
        {messages.length === 0 && (
          <div className="conversation-empty">
            <Sparkles size={36} />
            <h3>{t("ui.decisions_feel_easier_when_you_understand_the")}</h3>
            <p>
              {state.aiAvailable
                ? t("ui.ask_about_priorities_emergency_savings_or_changing")
                : t("ui.qwen_is_not_configured_local_mode_explains")}
            </p>
            <div className="suggestions">
              {[
                t("ui.why_does_the_emergency_fund_come_first"),
                t("ui.what_if_my_income_falls"),
                t("ui.is_my_goal_deadline_realistic"),
              ].map((q) => (
                <button key={q} onClick={() => setQuestion(q)}>
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="messages" aria-live="polite">
          {messages.map((m, i) => (
            <div key={i}>
              <p className="user-message">{m.question}</p>
              <div className="assistant-message">
                <strong>
                  <Sparkles size={16} />
                  {m.explanationOmitted
                    ? t("v2.verifiedResult")
                    : m.mode === "qwen"
                      ? t("ui.qwen_ai_assistant")
                      : t("ui.rulesbased_explanation")}
                </strong>
                <p>
                  {m.mode === "local"
                    ? m.plan
                      ? explain(m.plan, getLocale())
                      : financialText("startHere", getLocale())
                    : m.answer}
                </p>
                <small>
                  {m.explanationOmitted && t("v2.narrativeOmitted")}{" "}
                  {m.plan && t("v2.historicalPlan")}{" "}
                  {m.noticeKey
                    ? financialText(m.noticeKey, getLocale())
                    : m.notice}
                </small>
                {m.verified && (
                  <div className="verified-result">
                    <strong>{t("v2.verifiedResult")}</strong>
                    <VerifiedResult
                      value={m.verified.result}
                      onLesson={onLesson}
                    />
                  </div>
                )}
                {m.simulation && (
                  <>
                    <p>{t("simulation.disclaimer")}</p>
                    <AllocationView plan={m.simulation} />
                    <p>{explain(m.simulation, getLocale())}</p>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
        <form onSubmit={ask}>
          <p className="fine">{t("assistant.responseLanguage")}</p>
          <Field label={t("ui.your_question")}>
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={t("ui.what_would_you_like_to_understand_about")}
              maxLength={1000}
              required
              rows={3}
            />
          </Field>
          <label className="consent">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span>{t("ui.i_agree_to_share_my_question_and")}</span>
          </label>
          {error && <Notice>{error}</Notice>}
          <button
            className="button primary"
            disabled={busy || offline || !consent || !question.trim()}
          >
            {busy
              ? t("ui.preparing_an_explanation")
              : state.aiAvailable
                ? t("ui.ai_assistant")
                : t("ui.explain_my_latest_plan")}
          </button>
        </form>
      </section>
      <aside className="copilot-aside">
        <ShieldCheck />
        <h3>{t("ui.you_stay_in_control")}</h3>
        <p>{t("ui.the_assistant_offers_education_and_explanations_it")}</p>
        <p>{t("ui.ai_can_make_mistakes_for_major_decisions")}</p>
        <p className="fine">
          {t("ui.this_conversation_stays_only_in_page_memory")}
        </p>
      </aside>
    </div>
  );
}
export default function App() {
  useLocale();
  const [recoveryMode, setRecoveryMode] = useState(() =>
    ["reset", "verify"].includes(
      new URLSearchParams(location.search).get("accountAction") ?? "",
    ),
  );
  const [initialLogin, setInitialLogin] = useState(false);
  const account = useRef<string | null>(null);
  const [lessonRecommendation, setLessonRecommendation] = useState("cashflow");
  const [state, setState] = useState<State | null>(null),
    [loading, setLoading] = useState(true),
    [page, setPage] = useState<Page>("overview"),
    [offline, setOffline] = useState(!navigator.onLine),
    [error, setError] = useState(""),
    [installPrompt, setInstallPrompt] = useState<any>(null),
    [mobileNav, setMobileNav] = useState(false);
  async function refresh() {
    try {
      const next = await api<State>("/state");
      if (
        !next ||
        !next.balances ||
        ![
          next.safeToSpend,
          next.revision,
          ...Object.values(next.balances),
        ].every((n) => Number.isSafeInteger(n) && n >= 0) ||
        next.safeToSpend > next.balances.flexible
      )
        throw new ApiError("SERVER_VERSION_MISMATCH", 200);
      if (account.current !== next.accountId) {
        setLocale(next.locale);
        account.current = next.accountId;
      }
      setState(next);
      setError("");
    } catch (e) {
      if (
        e instanceof ApiError &&
        e.status === 401 &&
        e.code === "UNAUTHORIZED"
      ) {
        setState(null);
        account.current = null;
        setError("");
      } else {
        setError(errorText(e));
        throw e;
      }
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    refresh().catch(() => {});
    const online = () => {
        setOffline(false);
        refresh().catch(() => {});
      },
      off = () => setOffline(true);
    const prompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("online", online);
    window.addEventListener("offline", off);
    window.addEventListener("beforeinstallprompt", prompt);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("offline", off);
      window.removeEventListener("beforeinstallprompt", prompt);
    };
  }, []);
  function go(p: Page) {
    setPage(p);
    setMobileNav(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  async function logout() {
    try {
      await api("/auth/logout", {});
      setState(null);
      account.current = null;
      setPage("overview");
    } catch (e) {
      setError(errorText(e));
    }
  }
  async function exportData() {
    try {
      const data = await api("/export");
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "fincheck-data.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(errorText(e));
    }
  }
  if (recoveryMode)
    return (
      <main className="onboarding">
        <div className="brand-row">
          <Brand />
          <LanguageSwitcher />
        </div>
        <section className="panel">
          <h1>{t("account.help")}</h1>
          <AccountRecovery
            standalone
            onComplete={() => {
              setRecoveryMode(false);
              setInitialLogin(true);
              setState(null);
              account.current = null;
              refresh().catch(() => {});
            }}
          />
        </section>
      </main>
    );
  if (loading)
    return (
      <main className="loading">
        <Brand />
        <p>{t("ui.preparing_fincheck")}</p>
      </main>
    );
  if (!state)
    return (
      <>
        {error && (
          <div className="global-error">
            <Notice>
              {t(error)}{" "}
              <button onClick={() => refresh().catch(() => {})}>
                {t("ui.try_again")}
              </button>
            </Notice>
          </div>
        )}
        <Auth
          onSuccess={refresh}
          offline={offline}
          initialLogin={initialLogin}
          serverBlocked={error === "SERVER_VERSION_MISMATCH"}
        />
      </>
    );
  if (!state.onboarded)
    return (
      <main className="onboarding">
        <div className="brand-row">
          <Brand />
          <LanguageSwitcher authenticated />
        </div>
        <section className="panel">
          <h1>{t("ui.a_plan_that_starts_with_your_life")}</h1>
          <p className="muted">
            {t("ui.describe_your_situation_today_your_numbers_do")}
          </p>
          <ProfileForm
            state={state}
            onSaved={refresh}
            onboard
            disabled={offline}
          />
          <button className="text-button below" onClick={logout}>
            {t("ui.sign_out")}
          </button>
        </section>
      </main>
    );
  const title: Record<Page, string> = {
    overview: t("dashboard.hello", { name: state.profile.name }),
    income: t("ui.a_plan_for_every_income"),
    goals: t("ui.a_goal_behind_every_effort"),
    learn: t("ui.learn_a_little_move_forward_with_confidence"),
    copilot: t("ui.your_decisions_with_more_clarity"),
    settings: t("ui.settings_that_fit_your_circumstances"),
    spending: t("ui.where_plans_meet_real_life"),
    simulation: t("simulation.title"),
  };
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "mobile-open" : ""}`}>
        <Brand />
        <p className="sidebar-caption">
          {t("ui.check_your_finances_build_your_future")}
        </p>
        <nav aria-label={t("ui.main_navigation")}>
          {nav().map((n) => (
            <button
              key={n.id}
              onClick={() => go(n.id)}
              className={page === n.id ? "active" : ""}
            >
              <n.icon size={20} />
              {n.label}
            </button>
          ))}
          <button
            onClick={() => go("spending")}
            className={page === "spending" ? "active" : ""}
          >
            <Minus size={20} />
            {t("ui.transactions")}
          </button>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <Sprout />
            <strong>{t("ui.progress_at_your_own_pace")}</strong>
            <p>{t("ui.the_best_plan_is_one_you_can")}</p>
          </div>
          <button
            className={page === "settings" ? "active" : ""}
            onClick={() => go("settings")}
          >
            <Settings size={20} />
            {t("ui.settings")}
          </button>
          <button onClick={logout} disabled={offline}>
            <LogOut size={20} />
            {t("ui.sign_out")}
          </button>
          <div className="user-block">
            <span>{state.profile.name.slice(0, 1).toUpperCase()}</span>
            <div>
              <strong>{state.profile.name}</strong>
              <small>{t("ui.personal_account")}</small>
            </div>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            onClick={() => setMobileNav(!mobileNav)}
            aria-label={t("ui.open_navigation")}
            aria-expanded={mobileNav}
          >
            <Menu />
          </button>
          <span>{t("brand.name")}</span>
          <div>
            <LanguageSwitcher authenticated />
            {installPrompt && (
              <button
                className="text-button"
                onClick={async () => {
                  await installPrompt.prompt();
                  setInstallPrompt(null);
                }}
              >
                <Download size={16} />
                {t("ui.install_app")}
              </button>
            )}
            <span className="private-label">
              <ShieldCheck size={16} />
              {t("ui.private_personal")}
            </span>
          </div>
        </header>
        <main className="main-content">
          {offline && (
            <Notice>
              <WifiOff size={18} />
              {t("ui.you_are_offline_the_displayed_summary_may")}
            </Notice>
          )}
          {error && (
            <Notice>
              {t(error)}{" "}
              <button
                className="text-button"
                onClick={() => refresh().catch(() => {})}
              >
                {t("ui.reload_data")}
              </button>
            </Notice>
          )}
          <div className="page-heading">
            <div>
              <h1>{title[page]}</h1>
              <p>
                {page === "overview"
                  ? t("ui.give_every_rupiah_a_clearer_direction")
                  : t("ui.a_realistic_next_step_for_your_situation")}
              </p>
            </div>
            {page === "overview" && (
              <span className="today">{date(new Date().toISOString())}</span>
            )}
          </div>
          <div key={page} className="page-content">
            {(page === "income" || page === "spending") && (
              <NaturalEntry
                state={state}
                offline={offline}
                refresh={refresh}
                renderPlan={(plan) => <AllocationView plan={plan} />}
              />
            )}
            {page === "simulation" && (
              <Example state={state} close={() => go("overview")} />
            )}
            {page === "overview" && <Overview state={state} go={go} />}{" "}
            {page === "income" && (
              <>
                <Income state={state} refresh={refresh} offline={offline} />
                <BillsV2
                  state={state}
                  revision={state.revision}
                  refresh={refresh}
                  offline={offline}
                />
              </>
            )}{" "}
            {page === "goals" && (
              <Goals state={state} refresh={refresh} offline={offline} />
            )}{" "}
            {page === "spending" && (
              <>
                <Spending state={state} refresh={refresh} offline={offline} />
                <TransactionsV2
                  state={state}
                  refresh={refresh}
                  offline={offline}
                />
              </>
            )}{" "}
            {page === "learn" && (
              <EducationV2
                completedLessons={state.completedLessons}
                initialLesson={lessonRecommendation}
                refresh={refresh}
                offline={offline}
              />
            )}{" "}
            {page === "copilot" && (
              <Copilot
                state={state}
                offline={offline}
                onLesson={(id) => {
                  setLessonRecommendation(id);
                  go("learn");
                }}
              />
            )}{" "}
            {page === "settings" && (
              <>
                <section className="panel">
                  <h2>{t("ui.financial_profile_preferences")}</h2>
                  <LanguageSwitcher authenticated />
                  <p className="muted">
                    {t("ui.changes_apply_to_your_next_plan_previously")}
                  </p>
                  <ProfileForm
                    state={state}
                    onSaved={refresh}
                    disabled={offline}
                  />
                </section>
                <section className="panel below">
                  <h2>{t("ui.your_financial_data_belongs_to_you")}</h2>
                  <p>
                    {t(
                      "ui.download_your_profile_envelope_balances_goals_learning",
                    )}
                  </p>
                  <button
                    className="button secondary"
                    disabled={offline}
                    onClick={exportData}
                  >
                    <Download size={18} />
                    {t("ui.export_my_data")}
                  </button>
                  <p className="fine">
                    {t("ui.store_the_file_securely_it_contains_your")}
                  </p>
                </section>
                <section className="panel below">
                  <h2>{t("ui.how_fincheck_allocates_income")}</h2>
                  <p>{t("ui.first_cover_essentials_for_your_chosen_period")}</p>
                  <p className="fine">
                    {t("ui.these_proportions_are_an_initial_product_policy")}
                  </p>
                </section>
              </>
            )}
          </div>
          <footer className="app-footer">
            <span>
              {t("ui.fincheck_check_your_finances_build_your_future")}
            </span>
            <span>{t("ui.planning_records_not_a_bank_balance")}</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
