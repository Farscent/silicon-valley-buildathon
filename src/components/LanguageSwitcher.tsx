import { useState } from "react";
import { useLocale, setLocale, t } from "../i18n";
import { api } from "../api";
import type { Locale } from "../../shared/locale";
export function LanguageSwitcher({
  authenticated = false,
}: {
  authenticated?: boolean;
}) {
  const locale = useLocale();
  const [error, setError] = useState(false);
  async function choose(value: Locale) {
    setLocale(value);
    setError(false);
    if (authenticated) {
      try {
        await api("/preferences", { locale: value });
      } catch {
        setError(true);
      }
    }
  }
  return (
    <div className="language-control">
      <div
        role="group"
        className="language-switch"
        aria-label={t("language.choose")}
      >
        <button
          type="button"
          lang="id-ID"
          aria-label="Bahasa Indonesia"
          aria-pressed={locale === "id-ID"}
          onClick={() => choose("id-ID")}
        >
          ID
        </button>
        <span aria-hidden="true">|</span>
        <button
          type="button"
          lang="en-US"
          aria-label="English"
          aria-pressed={locale === "en-US"}
          onClick={() => choose("en-US")}
        >
          EN
        </button>
      </div>
      {error && <small role="status">{t("language.localOnly")}</small>}
    </div>
  );
}
