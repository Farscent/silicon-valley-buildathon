import type { Express, Request } from "express";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import {
  getEducationCatalog,
  educationSources,
  recommendations,
} from "../shared/education.ts";
import { normalizeLocale } from "../shared/locale.ts";
import { monthlySummary } from "./ledger.ts";
import { bills } from "./obligations.ts";
import { today, addDays } from "../shared/dates.ts";
import { DomainError } from "./domain.ts";
import type { State } from "./app.ts";
type Req = Request & { userId?: string };
export function migrateEducation(db: DatabaseSync) {
  db.exec(
    `CREATE TABLE IF NOT EXISTS learning_results(user_id TEXT NOT NULL,lesson_id TEXT NOT NULL,answers TEXT NOT NULL,score INTEGER NOT NULL,total INTEGER NOT NULL,completed_at TEXT,updated_at TEXT NOT NULL,PRIMARY KEY(user_id,lesson_id));`,
  );
}
export function installEducation(
  app: Express,
  db: DatabaseSync,
  load: (id: string) => State,
) {
  app.get("/api/education", (req: Req, res) => {
    const state = load(req.userId!),
      locale = normalizeLocale(req.get("x-fincheck-locale"));
    const summary = monthlySummary(db, req.userId!, today().slice(0, 7)),
      upcoming = bills(db, req.userId!, today(), addDays(today(), 30));
    res.json({
      lessons: getEducationCatalog(locale),
      sources: educationSources,
      completedLessons: state.completedLessons,
      results: db
        .prepare(
          "SELECT lesson_id,score,total,completed_at,updated_at FROM learning_results WHERE user_id=?",
        )
        .all(req.userId!),
      recommended: recommendations(state, {
        negativeCashFlow: summary.netCashFlow < 0,
        unfundedBills: upcoming.reduce((s, b) => s + b.unfunded, 0),
      }),
    });
  });
  app.post("/api/education/quiz", (req: Req, res) => {
    const input = z
        .object({
          lessonId: z.string().max(40),
          answers: z.record(z.string(), z.number().int().min(0).max(2)),
        })
        .strict()
        .parse(req.body),
      lesson = getEducationCatalog(
        normalizeLocale(req.get("x-fincheck-locale")),
      ).find((l) => l.id === input.lessonId);
    if (!lesson) throw new DomainError("LESSON_NOT_FOUND", 404);
    if (
      Object.keys(input.answers).length !== lesson.questions.length ||
      lesson.questions.some((q) => input.answers[q.id] === undefined)
    )
      throw new DomainError("VALIDATION_ERROR");
    const score = lesson.questions.filter(
        (q) => input.answers[q.id] === q.answer,
      ).length,
      completed = score === lesson.questions.length,
      now = new Date().toISOString();
    db.exec("BEGIN IMMEDIATE");
    try {
      db.prepare(
        `INSERT INTO learning_results VALUES (?,?,?,?,?,?,?) ON CONFLICT(user_id,lesson_id) DO UPDATE SET answers=excluded.answers,score=excluded.score,total=excluded.total,completed_at=COALESCE(learning_results.completed_at,excluded.completed_at),updated_at=excluded.updated_at`,
      ).run(
        req.userId!,
        lesson.id,
        JSON.stringify(input.answers),
        score,
        lesson.questions.length,
        completed ? now : null,
        now,
      );
      if (completed) {
        const state = load(req.userId!);
        state.completedLessons = [
          ...new Set([...state.completedLessons, lesson.id]),
        ];
        db.prepare("UPDATE accounts SET state=? WHERE user_id=?").run(
          JSON.stringify(state),
          req.userId!,
        );
      }
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    res.json({
      score,
      total: lesson.questions.length,
      completed,
      next: lesson.next,
      questions: lesson.questions.map((q) => ({
        id: q.id,
        correct: input.answers[q.id] === q.answer,
        answer: q.answer,
        explanation: q.explanation,
      })),
    });
  });
}
