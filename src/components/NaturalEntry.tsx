import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { api, ApiError } from "../api";
import { t, getLocale } from "../i18n";
import { formatMoney } from "../../shared/locale";
import { explain, type Snapshot, type Allocation } from "../../shared/finance";
import { today } from "../../shared/dates";
import { categories } from "./TransactionsV2";
type Draft = { transactionDate?: string; category?: string } & (
  | { kind: "income"; amount: number; note: string; days: number }
  | {
      kind: "expense";
      amount: number;
      note: string;
      envelope: "essentials" | "emergency" | "flexible";
    }
);
export function NaturalEntry({
  state,
  offline,
  refresh,
  renderPlan,
}: {
  state: Snapshot & { aiAvailable: boolean };
  offline: boolean;
  refresh: () => Promise<void>;
  renderPlan: (p: Allocation) => ReactNode;
}) {
  const [queue, setQueue] = useState<Draft[]>([]);
  const [text, setText] = useState(""),
    [consent, setConsent] = useState(false),
    [draft, setDraft] = useState<Draft | null>(null),
    [preview, setPreview] = useState<{
      plan?: Allocation;
      revision?: number;
    } | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(false);
  const commandId = useRef(crypto.randomUUID());
  async function interpret(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const result = await api("/entries/interpret-batch", {
        text,
        consent,
        locale: getLocale(),
      });
      setDraft(result.draft);
      setQueue(result.drafts?.slice(1) ?? []);
      setPreview(null);
      commandId.current = crypto.randomUUID();
    } catch (e) {
      setError(e instanceof ApiError ? e.code : "INTERNAL_SERVER_ERROR");
    } finally {
      setBusy(false);
    }
  }
  async function review(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    setError("");
    try {
      setPreview(
        draft.kind === "income"
          ? await api("/income/preview", {
              amount: draft.amount,
              days: draft.days,
              source: draft.note,
              transactionDate: draft.transactionDate ?? today(),
              category: draft.category ?? "income",
            })
          : {},
      );
    } catch (e) {
      setError(e instanceof ApiError ? e.code : "INTERNAL_SERVER_ERROR");
    } finally {
      setBusy(false);
    }
  }
  async function confirm() {
    if (!draft || !preview) return;
    setBusy(true);
    setError("");
    try {
      await api(
        draft.kind === "income" ? "/income/confirm" : "/movements",
        draft.kind === "income"
          ? {
              amount: draft.amount,
              days: draft.days,
              source: draft.note,
              transactionDate: draft.transactionDate ?? today(),
              category: draft.category ?? "income",
              revision: preview.revision,
              commandId: commandId.current,
            }
          : {
              amount: draft.amount,
              note: draft.note,
              transactionDate: draft.transactionDate ?? today(),
              category: draft.category ?? draft.envelope,
              envelope: draft.envelope,
              commandId: commandId.current,
            },
      );
      await refresh();
      setDraft(queue[0] ?? null);
      setQueue(queue.slice(1));
      setPreview(null);
      commandId.current = crypto.randomUUID();
      if (!queue.length) setText("");
      setSaved(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.code : "INTERNAL_SERVER_ERROR");
      if (e instanceof ApiError && e.status === 409) setPreview(null);
    } finally {
      setBusy(false);
    }
  }
  function update(changes: Partial<Draft>) {
    if (draft) setDraft({ ...draft, ...changes } as Draft);
    setPreview(null);
    commandId.current = crypto.randomUUID();
  }
  return (
    <section className="panel natural-entry">
      <details>
        <summary>{t("entry.title")}</summary>
        <p className="muted">{t("entry.help")}</p>
        {!state.aiAvailable ? (
          <p className="notice">{t("entry.unavailable")}</p>
        ) : (
          <form onSubmit={interpret}>
            <label className="field">
              <span>{t("entry.text")}</span>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={1000}
                rows={2}
                required
              />
            </label>
            <label className="consent">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                required
              />
              {t("entry.consent")}
            </label>
            <button
              className="button secondary"
              disabled={offline || busy || !consent}
            >
              {busy ? t("ui.processing") : t("entry.interpret")}
            </button>
          </form>
        )}
        {draft && (
          <form onSubmit={review} className="below">
            <h3>{t("entry.review")}</h3>
            <p>{draft.kind === "income" ? t("ui.income") : t("ui.expense")}</p>
            <div className="form-grid">
              <label className="field">
                <span>{t("v2.date")}</span>
                <input
                  type="date"
                  max={today()}
                  value={draft.transactionDate ?? today()}
                  required
                  onChange={(e) => update({ transactionDate: e.target.value })}
                />
              </label>
              <label className="field">
                <span>{t("v2.category")}</span>
                <select
                  value={
                    draft.category ??
                    (draft.kind === "income" ? "income" : draft.envelope)
                  }
                  onChange={(e) => update({ category: e.target.value })}
                >
                  {categories
                    .filter((k) =>
                      draft.kind === "income"
                        ? [
                            "income",
                            "salary",
                            "freelance",
                            "business",
                            "gift",
                            "other",
                          ].includes(k)
                        : ![
                            "income",
                            "salary",
                            "freelance",
                            "business",
                            "gift",
                            "transfer",
                            "opening_balance",
                          ].includes(k),
                    )
                    .map((k) => (
                      <option key={k} value={k}>
                        {t(`v2.${k}`)}
                      </option>
                    ))}
                </select>
              </label>
              <label className="field">
                <span>{t("ui.income_amount")}</span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  max="1000000000000"
                  value={draft.amount}
                  onChange={(e) => update({ amount: Number(e.target.value) })}
                  required
                />
              </label>
              <label className="field">
                <span>{t("ui.purpose")}</span>
                <input
                  value={draft.note}
                  onChange={(e) => update({ note: e.target.value })}
                  maxLength={draft.kind === "income" ? 80 : 160}
                  required
                />
              </label>
              {draft.kind === "income" ? (
                <label className="field">
                  <span>{t("ui.how_many_days_should_this_cover")}</span>
                  <input
                    type="number"
                    min="1"
                    max="365"
                    step="1"
                    value={draft.days}
                    onChange={(e) => update({ days: Number(e.target.value) })}
                    required
                  />
                </label>
              ) : (
                <label className="field">
                  <span>{t("ui.use_funds_from")}</span>
                  <select
                    value={draft.envelope}
                    onChange={(e) =>
                      update({ envelope: e.target.value as "essentials" })
                    }
                  >
                    <option value="essentials">
                      {t("ui.essential_expenses")}
                    </option>
                    <option value="emergency">{t("ui.emergency_fund")}</option>
                    <option value="flexible">
                      {t("ui.flexible_spending")}
                    </option>
                  </select>
                </label>
              )}
            </div>
            <button className="button secondary" disabled={offline || busy}>
              {t("entry.review")}
            </button>
          </form>
        )}
        {preview && draft && (
          <div className="below">
            {preview.plan ? (
              <>
                {renderPlan(preview.plan)}
                <p>{explain(preview.plan, getLocale())}</p>
              </>
            ) : (
              <p>
                {t("ui.expense")}: {formatMoney(draft.amount, getLocale())} ·{" "}
                {draft.note}
              </p>
            )}
            <button
              className="button primary"
              onClick={confirm}
              disabled={busy || offline}
            >
              {t("entry.confirm")}
            </button>
            <p className="fine">
              {t("ui.this_records_an_allocation_only_it_does")}
            </p>
          </div>
        )}
        {error && (
          <p className="notice" role="alert">
            {t(error)}
          </p>
        )}
        {saved && (
          <p className="notice good" role="status">
            {t("entry.saved")}
          </p>
        )}
      </details>
    </section>
  );
}
