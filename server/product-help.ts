import en from "../src/i18n/locales/en/ui.json";
import id from "../src/i18n/locales/id/ui.json";
import type { Locale } from "../shared/locale.ts";

const topics = ["add", "edit", "plan", "goals", "assistant"] as const;

export function productGuide(locale: Locale) {
  const copy = locale === "en-US" ? en : id;
  return Object.fromEntries(
    topics.map((topic) => [topic, copy[`guide.help.${topic}.body`]]),
  );
}

export function productAnswer(question: string, locale: Locale) {
  if (
    !/\b(how (to|do|can|should)|where (do|can|is)|bagaimana|gimana|cara|di mana)\b/i.test(
      question,
    )
  )
    return null;
  const intent =
    /\b(add|record|create|edit|delete|remove|adjust|change|use|hapus|menghapus|ubah|mengubah|sesuaikan|menyesuaikan|catat|mencatat|buat|membuat|nambah|tambah|pakai|menggunakan)\b/i;
  if (!intent.test(question)) return null;
  const guide = productGuide(
    /reply in english|answer in english|jawab (dalam )?bahasa inggris/i.test(
      question,
    )
      ? "en-US"
      : /reply in indonesian|jawab (dalam )?bahasa indonesia|answer in indonesian/i.test(
            question,
          )
        ? "id-ID"
        : locale,
  );
  if (/\b(goal|goals|tujuan|target tabungan)\b/i.test(question))
    return guide.goals;
  if (
    /\b(allocation|allocations|financial plan|my plan|alokasi|rencana keuangan|rencana)\b/i.test(
      question,
    )
  )
    return guide.plan;
  if (/\b(assistant|qwen|asisten)\b/i.test(question)) return guide.assistant;
  if (
    /\b(transaction|transactions|transaksi|income|expense|pemasukan|pengeluaran)\b/i.test(
      question,
    )
  )
    return /\b(edit|delete|remove|ubah|hapus|mengubah|menghapus)\b/i.test(
      question,
    )
      ? guide.edit
      : guide.add;
  return null;
}
