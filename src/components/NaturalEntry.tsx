import { useState } from "react";
import { api } from "../api";
import { t, getLocale } from "../i18n";
import { VError, code, money } from "./UX";
import type { EntryDraft } from "./TransactionsV2";

export function NaturalEntry({
  state,
  offline,
  onDraft,
  drafts: queue,
  setDrafts,
}: {
  state: { aiAvailable: boolean };
  offline: boolean;
  onDraft: () => void;
  drafts: EntryDraft[];
  setDrafts: (drafts: EntryDraft[]) => void;
}) {
  const [text, setText] = useState(""),
    [consent, setConsent] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <section className="panel natural-entry">
      <details open={queue.length ? true : undefined}>
        <summary>{t("entry.title")}</summary>
        <p className="muted">{t("entry.help")}</p>
        {!state.aiAvailable ? (
          <p className="notice">{t("entry.unavailable")}</p>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              setBusy(true);
              setError("");
              try {
                const result = await api<{
                  draft: EntryDraft;
                  drafts?: EntryDraft[];
                }>("/entries/interpret-batch", {
                  text,
                  consent,
                  locale: getLocale(),
                });
                setDrafts(result.drafts ?? [result.draft]);
              } catch (e) {
                setError(code(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            <label className="field">
              <span>{t("entry.text")}</span>
              <textarea
                rows={2}
                maxLength={1000}
                value={text}
                onChange={(e) => setText(e.target.value)}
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
              {t(busy ? "ui.processing" : "entry.interpret")}
            </button>
          </form>
        )}
        <VError error={error} />
        {queue[0] && (
          <div className="ux-impact">
            <p>
              {t(`ui.${queue[0].kind}`)} · {money(queue[0].amount)} ·{" "}
              {queue[0].note}
            </p>
            <button
              className="button secondary"
              disabled={offline}
              onClick={onDraft}
            >
              {t("entry.review")}
            </button>
          </div>
        )}
      </details>
    </section>
  );
}
