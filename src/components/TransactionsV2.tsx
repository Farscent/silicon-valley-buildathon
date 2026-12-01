import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useState,
  type ReactElement,
  type FormEvent,
  type ReactNode,
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { api, ApiError } from "../api";
import { t, useLocale, getLocale } from "../i18n";
import { formatMoney, formatDate } from "../../shared/locale";
import { today, period, addDays } from "../../shared/dates";
import type { Snapshot } from "../../shared/finance";
import type { Transaction } from "../../server/ledger";

export const categories = [
  "income",
  "salary",
  "freelance",
  "business",
  "gift",
  "essentials",
  "emergency",
  "goal",
  "flexible",
  "rent",
  "food",
  "transport",
  "utilities",
  "education",
  "debt",
  "family",
  "subscription",
  "other",
  "transfer",
  "opening_balance",
];
export const money = (n: number) => formatMoney(n, getLocale());
export function VField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{t("v2." + label)}</span>
      {Children.map(children, (child) =>
        isValidElement(child)
          ? cloneElement(child as ReactElement<Record<string, unknown>>, {
              "aria-label": t(`v2.${label}`),
            })
          : child,
      )}
    </label>
  );
}
export function VError({ error }: { error: string }) {
  return error ? (
    <p className="notice" role="alert">
      {t(error)}
    </p>
  ) : null;
}
export const code = (e: unknown) =>
  e instanceof ApiError ? e.code : "INTERNAL_SERVER_ERROR";
export function MonthControl({
  month,
  setMonth,
}: {
  month: string;
  setMonth: (m: string) => void;
}) {
  const locale = useLocale();
  return (
    <div className="month-control">
      <button
        className="icon-button"
        disabled={month <= "1900-01"}
        aria-label={t("v2.previous")}
        onClick={() => setMonth(period(month).previous)}
      >
        <ChevronLeft />
      </button>
      <VField label="period">
        <input
          type="month"
          min="1900-01"
          max="2100-12"
          value={month}
          onChange={(e) => e.target.value && setMonth(e.target.value)}
        />
      </VField>
      <button
        className="icon-button"
        disabled={month >= "2100-12"}
        aria-label={t("v2.next")}
        onClick={() => setMonth(addDays(period(month).end, 1).slice(0, 7))}
      >
        <ChevronRight />
      </button>
      <button
        className="text-button"
        onClick={() => setMonth(today().slice(0, 7))}
      >
        {t("v2.current")}
      </button>
      <strong>
        {new Intl.DateTimeFormat(locale, {
          month: "long",
          year: "numeric",
          timeZone: "Asia/Jakarta",
        }).format(new Date(month + "-01T00:00:00Z"))}
      </strong>
    </div>
  );
}
export function EnvelopeOptions({ state }: { state: Snapshot }) {
  return (
    <>
      {["essentials", "emergency", "flexible"].map((k) => (
        <option key={k} value={k}>
          {t("v2." + k)} ·{" "}
          {money(state.balances[k as keyof Snapshot["balances"]])}
        </option>
      ))}
      {state.goals.map((g) => (
        <option key={g.id} value={"goal:" + g.id}>
          {g.name} · {money(g.saved)}
        </option>
      ))}
    </>
  );
}
type Props = {
  state: Snapshot & { revision: number };
  refresh: () => Promise<void>;
  offline: boolean;
};
export function TransactionsV2({ state, refresh, offline }: Props) {
  const locale = useLocale(),
    [month, setMonth] = useState(today().slice(0, 7)),
    [filters, setFilters] = useState({
      type: "all",
      category: "",
      search: "",
      sort: "newest",
      from: "",
      to: "",
      min: "",
      max: "",
    }),
    [data, setData] = useState<any>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [selected, setSelected] = useState<Transaction | null>(null),
    [draft, setDraft] = useState<any>(null),
    [impact, setImpact] = useState<any>(null),
    [revisions, setRevisions] = useState<any[]>([]),
    [offset, setOffset] = useState(0);
  const [operation, setOperation] = useState<string>("");
  useEffect(() => {
    let active = true;
    const q = new URLSearchParams({
      month,
      offset: String(offset),
      ...Object.fromEntries(
        Object.entries(filters).filter(([, v]) => v !== ""),
      ),
    });
    setData(null);
    api("/transactions?" + q)
      .then((d) => {
        if (active) {
          setData(d);
          setError("");
        }
      })
      .catch((e) => active && setError(code(e)));
    return () => {
      active = false;
    };
  }, [month, filters, state.revision, offset]);
  async function select(row: Transaction) {
    setError("");
    setImpact(null);
    setSelected(row);
    setDraft({
      transactionId: row.id,
      revision: state.revision,
      version: row.version,
      description: row.description,
      transactionDate: row.transaction_date,
      category: row.category,
      ...(["income", "expense"].includes(row.kind)
        ? { amount: row.amount }
        : {}),
      void: false,
    });
    try {
      setRevisions((await api("/transactions/" + row.id)).revisions);
    } catch (e) {
      setError(code(e));
    }
  }
  async function preview(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setImpact(await api("/transactions/preview", draft));
      setOperation(crypto.randomUUID());
    } catch (e) {
      setError(code(e));
    } finally {
      setBusy(false);
    }
  }
  async function confirm() {
    setBusy(true);
    setError("");
    try {
      await api("/transactions/confirm", {
        ...draft,
        confirm: true,
        commandId: operation,
      });
      await refresh();
      setSelected(null);
      setImpact(null);
    } catch (e) {
      setError(code(e));
    } finally {
      setBusy(false);
    }
  }
  function filter(key: string, value: string) {
    setFilters((f) => ({ ...f, [key]: value }));
    setOffset(0);
  }
  return (
    <section className="panel below">
      <h2>{t("v2.archive")}</h2>
      <MonthControl
        month={month}
        setMonth={(m) => {
          setMonth(m);
          setOffset(0);
        }}
      />
      <p className="fine">{t("v2.incomplete")}</p>
      <VError error={error} />
      {data && (
        <>
          <dl className="ledger-summary">
            {[
              "income",
              "expenses",
              "netCashFlow",
              "openingBalance",
              "closingBalance",
              "essentialExpenses",
              "flexibleExpenses",
              "savingsAllocations",
              "emergencyContributions",
              "goalContributions",
            ].map((k) => (
              <div key={k}>
                <dt>{t("v2." + k)}</dt>
                <dd>{money(data.summary[k])}</dd>
              </div>
            ))}
          </dl>
          <details>
            <summary>{t("v2.comparison")}</summary>
            <p className="fine">{t("v2.noPercentage")}</p>
            {Object.entries(data.summary.comparison).map(
              ([key, value]: [string, any]) => (
                <p key={key}>
                  {t("v2." + key)}: {money(value.change)}{" "}
                  {value.percentage !== null &&
                    `(${new Intl.NumberFormat(locale).format(value.percentage)}%)`}
                </p>
              ),
            )}
            <h3>{t("v2.category")}</h3>
            {Object.entries(data.summary.categories).map(([key, value]) => (
              <p key={key}>
                {t("v2." + key)}: {money(value as number)} ·{" "}
                {money(
                  (value as number) -
                    (data.summary.previous.categories[key] ?? 0),
                )}
              </p>
            ))}
          </details>
        </>
      )}
      <div className="form-grid below">
        <VField label="search">
          <input
            value={filters.search}
            maxLength={160}
            onChange={(e) => filter("search", e.target.value)}
          />
        </VField>
        <VField label="type">
          <select
            value={filters.type}
            onChange={(e) => filter("type", e.target.value)}
          >
            {["all", "income", "expense", "transfer", "adjustment"].map((k) => (
              <option key={k} value={k}>
                {t("v2." + k)}
              </option>
            ))}
          </select>
        </VField>
        <VField label="category">
          <select
            value={filters.category}
            onChange={(e) => filter("category", e.target.value)}
          >
            <option value="">{t("v2.all")}</option>
            {categories.map((k) => (
              <option key={k} value={k}>
                {t("v2." + k)}
              </option>
            ))}
          </select>
        </VField>
        <VField label="sort">
          <select
            value={filters.sort}
            onChange={(e) => filter("sort", e.target.value)}
          >
            {["newest", "oldest", "highest", "lowest"].map((k) => (
              <option key={k} value={k}>
                {t("v2." + k)}
              </option>
            ))}
          </select>
        </VField>
      </div>
      <details>
        <summary>{t("v2.moreFilters")}</summary>
        <div className="form-grid">
          {["from", "to", "min", "max"].map((k) => (
            <VField key={k} label={k}>
              <input
                type={k === "from" || k === "to" ? "date" : "number"}
                min={k === "min" || k === "max" ? 0 : undefined}
                step="1"
                value={filters[k as keyof typeof filters]}
                onChange={(e) => filter(k, e.target.value)}
              />
            </VField>
          ))}
        </div>
      </details>
      {!data ? (
        <p role="status">{t("v2.load")}</p>
      ) : !data.transactions.length ? (
        <p className="empty">{t("v2.empty")}</p>
      ) : (
        <div className="history">
          {data.transactions.map((row: Transaction, i: number) => (
            <div key={row.id}>
              {(i === 0 ||
                data.transactions[i - 1].transaction_date !==
                  row.transaction_date) && (
                <h3 className="transaction-date">
                  {formatDate(row.transaction_date, locale)}
                </h3>
              )}
              <div className="history-row">
                <div>
                  <strong>{row.description || t("v2.opening_balance")}</strong>
                  <small>
                    {t("v2." + row.kind)} · {t("v2." + row.category)}
                    {row.estimated_date ? ` · ${t("v2.estimated")}` : ""}
                  </small>
                </div>
                <strong>
                  {row.kind === "expense"
                    ? "−"
                    : row.kind === "income"
                      ? "+"
                      : ""}
                  {money(row.amount)}
                </strong>
                <button
                  className="text-button"
                  disabled={offline || busy}
                  onClick={() => select(row)}
                >
                  {t("v2.edit")}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      {data && (
        <div className="month-control">
          {offset > 0 && (
            <button
              className="button secondary"
              onClick={() => setOffset((n) => Math.max(0, n - 100))}
            >
              {t("v2.previous")}
            </button>
          )}
          {offset + 100 < data.total && (
            <button
              className="button secondary"
              onClick={() => setOffset((n) => n + 100)}
            >
              {t("v2.loadMore")}
            </button>
          )}
        </div>
      )}
      {selected && draft && (
        <section className="correction below">
          <h3>{t("v2.details")}</h3>
          <form onSubmit={preview} onChange={() => setImpact(null)}>
            <div className="form-grid">
              {["income", "expense"].includes(selected.kind) && (
                <>
                  <VField label="type">
                    <select
                      value={draft.kind ?? selected.kind}
                      onChange={(e) =>
                        setDraft({ ...draft, kind: e.target.value })
                      }
                    >
                      {["income", "expense"].map((k) => (
                        <option key={k} value={k}>
                          {t(`v2.${k}`)}
                        </option>
                      ))}
                    </select>
                  </VField>
                  {(draft.kind ?? selected.kind) === "expense" && (
                    <VField label="envelope">
                      <select
                        defaultValue={
                          Object.keys(selected.deltas).find(
                            (k) => selected.deltas[k] < 0,
                          ) ?? "essentials"
                        }
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            envelope: e.target.value.startsWith("goal:")
                              ? "goal"
                              : e.target.value,
                            ...(e.target.value.startsWith("goal:")
                              ? { goalId: e.target.value.slice(5) }
                              : { goalId: undefined }),
                          })
                        }
                      >
                        <EnvelopeOptions state={state} />
                      </select>
                    </VField>
                  )}
                </>
              )}
              <VField label="description">
                <input
                  maxLength={160}
                  value={draft.description}
                  onChange={(e) =>
                    setDraft({ ...draft, description: e.target.value })
                  }
                />
              </VField>
              <VField label="date">
                <input
                  type="date"
                  max={today()}
                  required
                  value={draft.transactionDate}
                  onChange={(e) =>
                    setDraft({ ...draft, transactionDate: e.target.value })
                  }
                />
              </VField>
              <VField label="category">
                <select
                  value={draft.category}
                  onChange={(e) =>
                    setDraft({ ...draft, category: e.target.value })
                  }
                >
                  {categories.map((k) => (
                    <option key={k} value={k}>
                      {t("v2." + k)}
                    </option>
                  ))}
                </select>
              </VField>
              <VField label="amount">
                <input
                  type="number"
                  step="1"
                  min="1"
                  max="1000000000000"
                  required
                  disabled={!["income", "expense"].includes(selected.kind)}
                  value={draft.amount ?? selected.amount}
                  onChange={(e) =>
                    setDraft({ ...draft, amount: Number(e.target.value) })
                  }
                />
              </VField>
            </div>
            <label className="consent">
              <input
                type="checkbox"
                checked={draft.void}
                onChange={(e) => setDraft({ ...draft, void: e.target.checked })}
              />
              {t("v2.void")}
            </label>
            <p className="fine">{t("v2.impactNote")}</p>
            <button className="button secondary" disabled={busy || offline}>
              {t("v2.preview")}
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => setSelected(null)}
            >
              {t("v2.cancel")}
            </button>
          </form>
          {impact && (
            <div className="notice good">
              <strong>
                {t("v2.impact")}: {money(impact.recordedFundsChange)}
              </strong>
              <dl>
                {Object.entries(impact.change).map(([key, value]) => (
                  <div key={key}>
                    <dt>
                      {key.startsWith("goal:")
                        ? state.goals.find((g) => "goal:" + g.id === key)?.name
                        : t("v2." + key)}
                    </dt>
                    <dd>{money(value as number)}</dd>
                  </div>
                ))}
              </dl>
              {impact.billImpact && (
                <div>
                  <strong>{impact.billImpact.before.name}</strong>
                  {["reserved", "paid", "remaining"].map((key) => (
                    <p key={key}>
                      {t(`v2.${key}`)}: {money(impact.billImpact.before[key])} →{" "}
                      {money(impact.billImpact.after[key])}
                    </p>
                  ))}
                </div>
              )}
              <p>{t("v2.review")}</p>
              <button
                className="button primary"
                disabled={busy || offline}
                onClick={confirm}
              >
                {t("v2.confirm")}
              </button>
            </div>
          )}
          <details>
            <summary>
              {t("v2.revisions")} ({revisions.length})
            </summary>
            {revisions.map((r, i) => (
              <p key={i}>
                {formatDate(r.created_at, locale)} · {money(r.before.amount)} →{" "}
                {money(r.after.amount)}
              </p>
            ))}
          </details>
        </section>
      )}
      <TransferForm {...{ state, refresh, offline }} />
    </section>
  );
}
function TransferForm({ state, refresh, offline }: Props) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [id, setId] = useState(crypto.randomUUID());
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form);
    setBusy(true);
    setError("");
    try {
      await api("/transfers", {
        from: f.get("from"),
        to: f.get("to"),
        amount: Number(f.get("amount")),
        note: f.get("note"),
        transactionDate: f.get("date"),
        commandId: id,
      });
      await refresh();
      setId(crypto.randomUUID());
      form.reset();
    } catch (e) {
      setError(code(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="below">
      <summary>{t("v2.transfer")}</summary>
      <form onSubmit={submit} onChange={() => setId(crypto.randomUUID())}>
        <div className="form-grid">
          <VField label="source">
            <select name="from">
              <EnvelopeOptions state={state} />
            </select>
          </VField>
          <VField label="destination">
            <select name="to" defaultValue="emergency">
              <EnvelopeOptions state={state} />
            </select>
          </VField>
          <VField label="amount">
            <input
              name="amount"
              type="number"
              min="1"
              step="1"
              max="1000000000000"
              required
            />
          </VField>
          <VField label="date">
            <input
              name="date"
              type="date"
              defaultValue={today()}
              max={today()}
              required
            />
          </VField>
          <VField label="description">
            <input name="note" maxLength={160} required />
          </VField>
        </div>
        <VError error={error} />
        <button className="button secondary" disabled={busy || offline}>
          {t("v2.confirm")}
        </button>
      </form>
    </details>
  );
}
