import { formatDate } from "../../shared/locale";
import type { Snapshot } from "../../shared/finance";
import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api";
import { t, useLocale } from "../i18n";
import { today, addDays } from "../../shared/dates";
import { MonthControl, VField, VError, code, money } from "./TransactionsV2";
import { Plus } from "lucide-react";
import { Link, navigate } from "../routes";
import { useWrite } from "./UX";

export function BillsV2({
  revision,
  refresh,
  offline,
  state,
  monthQuery,
}: {
  revision: number;
  refresh: () => Promise<void>;
  offline: boolean;
  state: Snapshot & { safeToSpend: number };
  monthQuery?: string | null;
}) {
  const locale = useLocale();
  const month =
    monthQuery && /^(19\d\d|20\d\d|2100)-(0[1-9]|1[0-2])$/.test(monthQuery)
      ? monthQuery
      : today().slice(0, 7);
  const [data, setData] = useState<any>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [commandId, setCommandId] = useState(crypto.randomUUID());
  useEffect(() => {
    let active = true;
    api("/planning?month=" + month)
      .then((d) => {
        if (active) setData(d);
      })
      .catch((e) => active && setError(code(e)));
    return () => {
      active = false;
    };
  }, [month, revision]);
  async function write(path: string, body: unknown) {
    setBusy(true);
    setError("");
    try {
      await api(path, body);
      await refresh();
      setCommandId(crypto.randomUUID());
    } catch (e) {
      setError(code(e));
    } finally {
      setBusy(false);
    }
  }
  function preferences(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void write("/planning/preferences", {
      expectedIncome: Number(f.get("expectedIncome")),
      nextIncomeDate: f.get("nextIncomeDate") || null,
      emergencyPercent: Number(f.get("emergencyPercent")),
      goalPercent: Number(f.get("goalPercent")),
      commandId,
    });
  }
  return (
    <section className="panel studio-bills">
      <div className="ux-row">
        <MonthControl
          month={month}
          setMonth={(m) => navigate(`/bills?month=${m}`, { keepScroll: true })}
        />
        {!offline && (
          <Link
            className="button primary"
            href={`/bills/new?from=${encodeURIComponent(`/bills?month=${month}`)}`}
          >
            <Plus size={18} />
            {t("v2.addBill")}
          </Link>
        )}
      </div>
      <VError error={error} />
      {data && (
        <>
          <p>
            {formatDate(data.context.start, locale)} –{" "}
            {formatDate(data.context.end, locale)} ·{" "}
            {t("v2." + data.context.assumption)}
          </p>
          <p className="fine">{t("v2.periodNote")}</p>
          <dl className="ledger-summary">
            {[
              "existingEssentials",
              "reservedBills",
              "outstandingBills",
              "unfundedBills",
              "livingEstimate",
              "expectedIncome",
            ].map((k) => (
              <div key={k}>
                <dt>{t("v2." + k)}</dt>
                <dd>{money(data.context[k])}</dd>
              </div>
            ))}
          </dl>
          <details>
            <summary>{t("v2.preferences")}</summary>
            <form
              onSubmit={preferences}
              onChange={() => setCommandId(crypto.randomUUID())}
              key={revision}
            >
              <div className="form-grid">
                {["expectedIncome", "emergencyPercent", "goalPercent"].map(
                  (k) => (
                    <VField key={k} label={k}>
                      <input
                        name={k}
                        type="number"
                        required
                        min="0"
                        step="1"
                        max={k === "expectedIncome" ? 1000000000000 : 100}
                        defaultValue={
                          data.preferences[
                            {
                              expectedIncome: "expected_income",
                              emergencyPercent: "emergency_percent",
                              goalPercent: "goal_percent",
                            }[k]!
                          ]
                        }
                      />
                    </VField>
                  ),
                )}
                <VField label="nextIncome">
                  <input
                    name="nextIncomeDate"
                    type="date"
                    min={addDays(today(), 1)}
                    defaultValue={data.preferences.next_income_date ?? ""}
                  />
                </VField>
              </div>
              <button className="button secondary" disabled={busy || offline}>
                {t("v2.preferences")}
              </button>
            </form>
          </details>
          <details>
            <summary>{t("v2.monthlyRecords")}</summary>
            <dl className="ledger-summary">
              {[
                "income",
                "expenses",
                "netCashFlow",
                "savingsAllocations",
                "emergencyContributions",
                "goalContributions",
              ].map((key) => (
                <div key={key}>
                  <dt>{t(`v2.${key}`)}</dt>
                  <dd>{money(data.summary[key])}</dd>
                </div>
              ))}
            </dl>
          </details>
          <details>
            <summary>{t("v2.currentReserves")}</summary>
            <p>
              {t("v2.emergency")}: {money(state.balances.emergency)} /{" "}
              {money(
                state.profile.monthlyEssentials * state.profile.emergencyMonths,
              )}
            </p>
            <p>
              {t("v2.safeToSpend")}: {money(state.safeToSpend)}
            </p>
            {state.goals
              .filter((goal) => goal.status !== "deleted")
              .map((goal) => (
                <p key={goal.id}>
                  {goal.name}: {money(goal.saved)} / {money(goal.target)}
                </p>
              ))}
          </details>
          <p className="fine">{t("v2.billNote")}</p>
          {!data.monthlyBills.length && <p>{t("v2.noBills")}</p>}
          {data.monthlyBills.map((bill: any) => (
            <article className="bill-row" key={bill.instanceId}>
              <h3>{bill.name}</h3>
              <p>
                {formatDate(bill.dueDate, locale)} · {t("v2." + bill.frequency)}{" "}
                · {money(bill.amount)}
              </p>
              <p>
                {t("v2.fundingStatus")}: {t("v2." + bill.fundingStatus)} ·{" "}
                {t("v2.paymentStatus")}: {t("v2." + bill.paymentStatus)}
              </p>
              <p>
                {t("v2.remaining")}: {money(bill.remaining)} ·{" "}
                {t("v2.reserved")}: {money(bill.reserved)} · {t("v2.paid")}:{" "}
                {money(bill.paid)}
              </p>
              {bill.remaining > 0 && (
                <div className="form-grid">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void write("/bills/reserve", {
                        instanceId: bill.instanceId,
                        amount: Number(
                          new FormData(e.currentTarget).get("amount"),
                        ),
                        revision,
                        commandId,
                      });
                    }}
                    onChange={() => setCommandId(crypto.randomUUID())}
                  >
                    <VField label="reserved">
                      <input
                        type="number"
                        name="amount"
                        min="0"
                        step="1"
                        max={bill.remaining}
                        defaultValue={bill.reserved}
                        required
                      />
                    </VField>
                    <button
                      className="button secondary"
                      disabled={busy || offline}
                    >
                      {t("v2.reserve")}
                    </button>
                  </form>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      void write("/movements", {
                        envelope: "essentials",
                        billInstanceId: bill.instanceId,
                        category: bill.category,
                        amount: Number(f.get("amount")),
                        note: bill.name,
                        transactionDate: f.get("date"),
                        commandId,
                      });
                    }}
                    onChange={() => setCommandId(crypto.randomUUID())}
                  >
                    <VField label="amount">
                      <input
                        name="amount"
                        type="number"
                        min="1"
                        step="1"
                        max={bill.remaining}
                        required
                      />
                    </VField>
                    <VField label="date">
                      <input
                        name="date"
                        type="date"
                        max={today()}
                        defaultValue={today()}
                        required
                      />
                    </VField>
                    <button
                      className="button secondary"
                      disabled={busy || offline}
                    >
                      {t("v2.pay")}
                    </button>
                  </form>
                </div>
              )}
              <details>
                <summary>{t("v2.end")}</summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void write("/bills/end", {
                      id: bill.id,
                      endDate: new FormData(e.currentTarget).get("endDate"),
                      commandId,
                    });
                  }}
                  onChange={() => setCommandId(crypto.randomUUID())}
                >
                  <VField label="endBill">
                    <input
                      type="date"
                      name="endDate"
                      min={bill.start_date}
                      defaultValue={bill.dueDate}
                      required
                    />
                  </VField>
                  <button
                    className="button secondary"
                    disabled={busy || offline}
                  >
                    {t("v2.end")}
                  </button>
                </form>
              </details>
            </article>
          ))}
        </>
      )}
    </section>
  );
}

export function BillForm({
  refresh,
  offline,
  done,
  close,
}: {
  refresh: () => Promise<void>;
  offline: boolean;
  done: () => void;
  close: () => void;
}) {
  const { write, run, busy, error } = useWrite(refresh, done);
  function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void run(() =>
      write("/bills", {
        name: f.get("name"),
        amount: Number(f.get("amount")),
        category: f.get("category"),
        frequency: f.get("frequency"),
        startDate: f.get("startDate"),
        priority: Number(f.get("priority")),
      }),
    );
  }
  return (
    <section className="panel ux-form-page" aria-label={t("v2.addBill")}>
      <div className="ux-sheet-body">
        <form className="ux-form" onSubmit={create}>
          <div className="form-grid">
            <VField label="billName">
              <input name="name" maxLength={80} required />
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
            <VField label="category">
              <select name="category">
                {[
                  "rent",
                  "utilities",
                  "transport",
                  "education",
                  "debt",
                  "family",
                  "subscription",
                  "other",
                ].map((k) => (
                  <option key={k} value={k}>
                    {t("v2." + k)}
                  </option>
                ))}
              </select>
            </VField>
            <VField label="frequency">
              <select name="frequency" defaultValue="monthly">
                {["once", "weekly", "monthly", "yearly"].map((k) => (
                  <option key={k} value={k}>
                    {t("v2." + k)}
                  </option>
                ))}
              </select>
            </VField>
            <VField label="due">
              <input
                name="startDate"
                type="date"
                defaultValue={today()}
                required
              />
            </VField>
            <VField label="priority">
              <input
                name="priority"
                type="number"
                min="1"
                max="3"
                step="1"
                defaultValue="1"
                required
              />
            </VField>
          </div>
          <VError error={error} />
          <div className="ux-actions">
            <button
              type="button"
              className="button secondary"
              onClick={close}
              disabled={busy}
            >
              {t("ux.cancel")}
            </button>
            <button className="button primary" disabled={busy || offline}>
              {t("v2.addBill")}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
