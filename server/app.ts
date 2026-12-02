import { installRecovery, type MailConfig } from "./account-recovery.ts";
import express, { type Request } from "express";
import { API_VERSION } from "../shared/api-version.ts";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import {
  randomBytes,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import type { DatabaseSync } from "node:sqlite";
import {
  allocate,
  explain,
  financialText,
  MAX_MONEY,
  type Snapshot,
  type Allocation,
} from "../shared/finance.ts";
import { userTools } from "./ai-tools.ts";
import { aiConfigured, probeProvider } from "./provider.ts";
import {
  explainWithQwen,
  interpretEntry,
  interpretEntries,
  QwenError,
} from "./qwen.ts";
import { DomainError } from "./domain.ts";
import {
  recordFinancialCommand,
  assertLedger,
  applyDeltas,
  vector,
  transactions,
} from "./ledger.ts";
import { productAnswer, suggestionReply } from "./product-help.ts";

import {
  allocationAmounts,
  allocationDeltas,
  allocationWarnings,
  currentAllocation,
  expenseFunding,
  fundingCategory,
  incomeRecommendation,
} from "./autonomy.ts";
import { ensureReservations, payment, planContext } from "./obligations.ts";
import { today, validDate } from "../shared/dates.ts";
import { installEducation, learningContext } from "./education.ts";
import { installV2 } from "./v2.ts";
import { lessons } from "../shared/lessons.ts";
import { normalizeLocale } from "../shared/locale.ts";
import {
  errorMessage,
  legacyErrors,
  type ErrorCode,
} from "../shared/errors.ts";

const scrypt = promisify(scryptCallback);
const amount = z.number().int().min(0).max(MAX_MONEY);
const positive = amount.refine((n) => n > 0, "Nominal harus lebih dari nol.");
const profileSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    incomeType: z.enum(["irregular", "monthly"]),
    monthlyEssentials: amount,
    emergencyMonths: z.number().int().min(1).max(12),
    horizonDays: z.number().int().min(1).max(365),
  })
  .strict();
const id = z.string().uuid();
export type State = Snapshot & {
  onboarded: boolean;
  revision: number;
  completedLessons: string[];
  guideFinished?: boolean;
};
type SessionRequest = Request & { userId?: string };
type Config = MailConfig & {
  qwenProvider?: "ollama" | "dashscope" | "fallback";
  trustProxy?: boolean;
  secureCookie?: boolean;
  qwenKey?: string;
  qwenBase?: string;
  qwenModel?: string;
  providerFetch?: typeof fetch;
};
const hash = (v: string) => createHash("sha256").update(v).digest("hex");
class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
function empty(name: string): State {
  return {
    profile: {
      name,
      incomeType: "irregular",
      monthlyEssentials: 0,
      emergencyMonths: 3,
      horizonDays: 30,
    },
    balances: { essentials: 0, emergency: 0, flexible: 0 },
    goals: [],
    completedLessons: [],
    onboarded: false,
    revision: 0,
  };
}
export function createApp(db: DatabaseSync, config: Config = {}) {
  const app = express();
  if (config.trustProxy) app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.disable("etag");
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:"],
          connectSrc: ["'self'"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          upgradeInsecureRequests: config.secureCookie ? [] : null,
        },
      },
    }),
  );
  app.use("/api", (_req, res, next) => {
    res.set("X-FinCheck-API-Version", API_VERSION);
    res.set("Cache-Control", "no-store");
    const locale = normalizeLocale(
      _req.get("x-fincheck-locale") ?? _req.get("accept-language"),
    );
    res.locals.locale = locale;
    res.set("Content-Language", locale);
    res.set("X-Request-Id", randomUUID());
    const original = res.json.bind(res);
    res.json = ((body: unknown) => {
      if (body && typeof body === "object" && "success" in body)
        return original(body);
      if (res.statusCode >= 400) {
        const value = body as {
          error?: string | { code?: string; details?: unknown };
        };
        const fallback: Record<number, ErrorCode> = {
          400: "VALIDATION_ERROR",
          401: "UNAUTHORIZED",
          403: "FORBIDDEN_ORIGIN",
          404: "NOT_FOUND",
          413: "PAYLOAD_TOO_LARGE",
          415: "JSON_REQUIRED",
          429: "RATE_LIMITED",
          502: "BACKEND_UNAVAILABLE",
        };
        const code =
          typeof value?.error === "object" && value.error?.code
            ? value.error.code
            : typeof value?.error === "string" && legacyErrors[value.error]
              ? legacyErrors[value.error]
              : (fallback[res.statusCode] ?? "INTERNAL_SERVER_ERROR");
        return original({
          success: false,
          error: {
            code,
            message: errorMessage(code, locale),
            requestId: res.get("X-Request-Id"),
            ...(typeof value?.error === "object" && value.error.details
              ? { details: value.error.details }
              : {}),
          },
        });
      }
      return original({ success: true, data: body });
    }) as typeof res.json;
    next();
  });
  const metrics = { requests: 0, errors: 0, totalLatencyMs: 0, aiFailures: 0 };
  app.use("/api", (_req, res, next) => {
    const start = performance.now();
    res.once("finish", () => {
      const duration = Math.round(performance.now() - start);
      metrics.requests++;
      metrics.totalLatencyMs += duration;
      if (res.statusCode >= 400) metrics.errors++;
      if (res.statusCode >= 500)
        console.warn(
          JSON.stringify({
            event: "api_error",
            requestId: res.get("X-Request-Id"),
            status: res.statusCode,
            latencyMs: duration,
          }),
        );
    });
    next();
  });
  app.get("/api/health", (_req, res) => {
    db.prepare("SELECT 1").get();
    res.json({
      application: "fincheck",
      status: "ok",
      database: "ok",
      apiVersion: API_VERSION,
    });
  });
  app.use("/api", (req, res, next) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      const origin = req.get("origin");
      if (
        req.get("sec-fetch-site") === "cross-site" ||
        (origin && origin !== `${req.protocol}://${req.get("host")}`)
      ) {
        res.status(403).json({ error: "Permintaan dari situs lain ditolak." });
        return;
      }
      if (!req.is("application/json")) {
        res.status(415).json({ error: "Gunakan JSON." });
        return;
      }
    }
    next();
  });
  app.use(express.json({ limit: "24kb" }));
  const authLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Terlalu banyak percobaan. Coba lagi dalam 15 menit." },
  });
  app.use("/api/auth", authLimit);
  const recovery = installRecovery(app, db, config);
  function load(userId: string): State {
    const row = db
      .prepare("SELECT state FROM accounts WHERE user_id=?")
      .get(userId) as { state: string };
    return JSON.parse(row.state);
  }
  function save(userId: string, state: State) {
    state.revision++;
    db.prepare("UPDATE accounts SET state=? WHERE user_id=?").run(
      JSON.stringify(state),
      userId,
    );
  }
  function session(req: Request) {
    const cookie = req.headers.cookie
      ?.split(";")
      .map((s) => s.trim())
      .find((s) => s.startsWith("ruang_session="))
      ?.slice(14);
    return cookie ? hash(cookie) : "";
  }
  function setSession(res: express.Response, userId: string) {
    const token = randomBytes(32).toString("hex");
    db.prepare("DELETE FROM sessions WHERE expires < ?").run(Date.now());
    db.prepare("INSERT INTO sessions VALUES (?,?,?)").run(
      hash(token),
      userId,
      Date.now() + 7 * 86400000,
    );
    res.cookie("ruang_session", token, {
      httpOnly: true,
      sameSite: "strict",
      secure: !!config.secureCookie,
      maxAge: 7 * 86400000,
      path: "/",
    });
  }
  const credentials = z.object({
    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((s) => s.toLowerCase()),
    password: z.string().min(10).max(128),
  });
  app.post("/api/auth/register", async (req, res) => {
    const input = credentials
      .extend({
        name: z.string().trim().min(1).max(60),
        locale: z.enum(["id-ID", "en-US"]).optional(),
      })
      .parse(req.body);
    const salt = randomBytes(16).toString("hex");
    const key = (await scrypt(input.password, salt, 64)) as Buffer;
    const userId = randomUUID();
    db.exec("BEGIN IMMEDIATE");
    try {
      if (db.prepare("SELECT id FROM users WHERE email=?").get(input.email))
        throw new HttpError(
          409,
          "Email sudah terdaftar. Masuk atau gunakan email lain.",
        );
      db.prepare("INSERT INTO users VALUES (?,?,?,?,?)").run(
        userId,
        input.email,
        `${salt}:${key.toString("hex")}`,
        input.name,
        new Date().toISOString(),
      );
      db.prepare("INSERT INTO accounts VALUES (?,?)").run(
        userId,
        JSON.stringify(empty(input.name)),
      );
      db.prepare("INSERT INTO preferences (user_id,locale) VALUES (?,?)").run(
        userId,
        input.locale ?? "id-ID",
      );
      db.prepare("INSERT INTO ledger_origins VALUES (?,?,0)").run(
        userId,
        today(),
      );
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    if (config.requireEmailVerification) {
      await recovery.issue(input.email, "verify");
      res.status(201).json({ ok: true, requiresVerification: true });
      return;
    }
    setSession(res, userId);
    res.status(201).json({ ok: true });
  });
  app.post("/api/auth/login", async (req, res) => {
    const input = credentials.parse(req.body);
    const user = db
      .prepare("SELECT id,password FROM users WHERE email=?")
      .get(input.email) as { id: string; password: string } | undefined;
    const [salt, expected] = (
      user?.password ?? `${"0".repeat(32)}:${"0".repeat(128)}`
    ).split(":");
    const actual = (await scrypt(input.password, salt, 64)) as Buffer;
    if (!user || !timingSafeEqual(actual, Buffer.from(expected, "hex")))
      throw new HttpError(401, "Email atau kata sandi tidak cocok.");
    if (config.requireEmailVerification && !recovery.verified(user.id))
      throw new DomainError("EMAIL_NOT_VERIFIED", 403);
    setSession(res, user.id);
    res.json({ ok: true });
  });
  app.use("/api", (req: SessionRequest, res, next) => {
    const row = db
      .prepare("SELECT user_id FROM sessions WHERE token=? AND expires>?")
      .get(session(req), Date.now()) as { user_id: string } | undefined;
    if (!row) {
      res.status(401).json({ error: "Silakan masuk untuk melanjutkan." });
      return;
    }
    if (config.requireEmailVerification && !recovery.verified(row.user_id)) {
      res.status(403).json({ error: { code: "EMAIL_NOT_VERIFIED" } });
      return;
    }
    req.userId = row.user_id;
    next();
  });
  app.post("/api/auth/logout", (req, res) => {
    db.prepare("DELETE FROM sessions WHERE token=?").run(session(req));
    res.clearCookie("ruang_session", {
      path: "/",
      httpOnly: true,
      sameSite: "strict",
      secure: !!config.secureCookie,
    });
    res.json({ ok: true });
  });
  function events(userId: string) {
    return (
      db
        .prepare(
          "SELECT id,kind,payload,created_at FROM events WHERE user_id=? ORDER BY rowid DESC LIMIT 200",
        )
        .all(userId) as {
        id: string;
        kind: string;
        payload: string;
        created_at: string;
      }[]
    ).map((row) => ({ ...row, payload: JSON.parse(row.payload) }));
  }
  app.get("/api/state", (req: SessionRequest, res) => {
    const current = load(req.userId!);
    const receipt = transactions(db, req.userId!)
      .filter((row) => row.kind === "income" && !row.voided)
      .at(-1);
    const essentialFundingShortfall = current.onboarded
      ? planContext(db, req.userId!, current, 0, current.profile.horizonDays)
          .plan.shortfall
      : 0;
    res.json({
      ...current,
      latestGoalPace: receipt?.plan
        ? {
            days: receipt.plan.days,
            amounts: Object.fromEntries(
              Object.entries(receipt.deltas).filter(([key]) =>
                key.startsWith("goal:"),
              ),
            ),
          }
        : null,
      essentialFundingShortfall,
      safeToSpend: Math.max(
        0,
        current.balances.flexible -
          essentialFundingShortfall -
          (current.uncovered ?? 0),
      ),
      events: events(req.userId!),
      aiAvailable: aiConfigured(config),
      accountId: req.userId!,
      locale:
        (
          db
            .prepare("SELECT locale FROM preferences WHERE user_id=?")
            .get(req.userId!) as { locale: string } | undefined
        )?.locale ?? "id-ID",
    });
  });
  app.post("/api/preferences", (req: SessionRequest, res) => {
    const input = z
      .object({ locale: z.enum(["id-ID", "en-US"]) })
      .strict()
      .parse(req.body);
    db.prepare(
      "INSERT INTO preferences(user_id,locale) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET locale=excluded.locale",
    ).run(req.userId!, input.locale);
    res.json(input);
  });
  app.post("/api/guide", (req: SessionRequest, res) => {
    z.object({ finished: z.literal(true) })
      .strict()
      .parse(req.body);
    db.prepare(
      "UPDATE accounts SET state=json_set(state,'$.guideFinished',json('true')) WHERE user_id=?",
    ).run(req.userId!);
    res.json({ finished: true });
  });
  app.get("/api/export", (req: SessionRequest, res) => {
    const all = db
      .prepare(
        "SELECT id,kind,payload,created_at FROM events WHERE user_id=? ORDER BY rowid",
      )
      .all(req.userId!)
      .map((row) => ({ ...row, payload: JSON.parse(row.payload as string) }));
    res
      .set("Content-Disposition", 'attachment; filename="fincheck-data.json"')
      .json({
        exportedAt: new Date().toISOString(),
        state: load(req.userId!),
        preferences: {
          locale:
            (
              db
                .prepare("SELECT locale FROM preferences WHERE user_id=?")
                .get(req.userId!) as { locale: string } | undefined
            )?.locale ?? "id-ID",
        },
        events: all,
        transactions: db
          .prepare("SELECT * FROM transactions WHERE user_id=?")
          .all(req.userId!),
        transactionRevisions: db
          .prepare("SELECT * FROM transaction_revisions WHERE user_id=?")
          .all(req.userId!),
        bills: db
          .prepare("SELECT * FROM bills WHERE user_id=?")
          .all(req.userId!),
        reservations: db
          .prepare("SELECT * FROM bill_reservations WHERE user_id=?")
          .all(req.userId!),
        planningPreferences:
          db
            .prepare("SELECT * FROM planning_preferences WHERE user_id=?")
            .get(req.userId!) ?? null,
        planningWindow:
          db
            .prepare("SELECT * FROM planning_windows WHERE user_id=?")
            .get(req.userId!) ?? null,
        learning: db
          .prepare("SELECT * FROM learning_results WHERE user_id=?")
          .all(req.userId!),
      });
  });
  function command(
    req: SessionRequest,
    kind: string,
    commandId: string,
    mutate: (state: State) => unknown,
  ) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const existing = db
        .prepare(
          "SELECT kind,payload FROM events WHERE user_id=? AND command_id=?",
        )
        .get(req.userId!, commandId) as
        { kind: string; payload: string } | undefined;
      const requestHash = hash(JSON.stringify(req.body));
      if (existing) {
        const fingerprint = db
          .prepare(
            "SELECT hash FROM command_fingerprints WHERE user_id=? AND command_id=?",
          )
          .get(req.userId!, commandId) as { hash: string } | undefined;
        if (fingerprint && fingerprint.hash !== requestHash)
          throw new HttpError(409, "ID permintaan sudah digunakan.");
        if (existing.kind !== kind)
          throw new HttpError(409, "ID permintaan sudah digunakan.");
        db.exec("COMMIT");
        return { duplicate: true, payload: JSON.parse(existing.payload) };
      }
      const state = load(req.userId!);
      assertLedger(db, req.userId!, state);
      const before = structuredClone(state);
      const payload = mutate(state);
      ensureReservations(db, req.userId!, state);
      const eventId = randomUUID(),
        at = new Date().toISOString();
      recordFinancialCommand(
        db,
        req.userId!,
        eventId,
        kind,
        payload,
        before,
        state,
        req.body,
        at,
      );
      assertLedger(db, req.userId!, state);
      save(req.userId!, state);
      db.prepare("INSERT INTO events VALUES (?,?,?,?,?,?)").run(
        eventId,
        req.userId!,
        kind,
        JSON.stringify(payload),
        at,
        commandId,
      );
      db.prepare("INSERT INTO command_fingerprints VALUES (?,?,?)").run(
        req.userId!,
        commandId,
        requestHash,
      );
      db.exec("COMMIT");
      return { duplicate: false, payload };
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  app.post("/api/profile", (req: SessionRequest, res) => {
    const input = z
      .object({
        profile: profileSchema,
        initialEmergency: amount.optional(),
        initialFunds: amount.optional(),
        revision: z.number().int().min(0),
        commandId: id,
      })
      .strict()
      .parse(req.body);
    res.json(
      command(req, "profile", input.commandId, (state) => {
        if (state.revision !== input.revision)
          throw new HttpError(
            409,
            "Data berubah. Muat ulang sebelum menyimpan.",
          );
        if (
          state.onboarded &&
          (input.initialEmergency !== undefined ||
            input.initialFunds !== undefined)
        )
          throw new HttpError(400, "Saldo awal hanya dapat diisi saat mulai.");
        state.profile = input.profile;
        if (!state.onboarded) {
          if (input.initialEmergency)
            applyDeltas(state, { emergency: input.initialEmergency });
          if (input.initialFunds)
            applyDeltas(state, { unallocated: input.initialFunds });
        }
        state.onboarded = true;
        return { profile: input.profile };
      }),
    );
  });
  const incomeSchema = z
    .object({
      amount: positive,
      days: z.number().int().min(1).max(365),
      source: z.string().trim().max(160),
      transactionDate: z
        .string()
        .refine((v) => validDate(v) && v <= today())
        .optional(),
      category: z
        .enum(["income", "salary", "freelance", "business", "gift", "other"])
        .optional(),
    })
    .strict();
  app.post("/api/income/preview", (req: SessionRequest, res) => {
    const input = incomeSchema.parse(req.body);
    const state = load(req.userId!);
    if (!state.onboarded)
      throw new HttpError(400, "Lengkapi profil terlebih dahulu.");
    const { plan, context } = incomeRecommendation(
      db,
      req.userId!,
      state,
      input.amount,
      input.days,
      input.transactionDate ?? today(),
    );
    res.json({
      context,
      plan,
      explanation: explain(plan, res.locals.locale),
      revision: state.revision,
    });
  });
  app.post("/api/income/confirm", (req: SessionRequest, res) => {
    const input = incomeSchema
      .extend({
        revision: z.number().int().min(0),
        commandId: id,
        allocations: allocationAmounts.optional(),
        acknowledge: z.boolean().optional(),
      })
      .parse(req.body);
    res.json(
      command(req, "income", input.commandId, (state) => {
        if (!state.onboarded)
          throw new HttpError(400, "Lengkapi profil terlebih dahulu.");
        if (state.revision !== input.revision)
          throw new HttpError(
            409,
            "Saldo berubah. Buat pratinjau baru sebelum konfirmasi.",
          );
        const {
          plan: recommended,
          context,
          covered,
        } = incomeRecommendation(
          db,
          req.userId!,
          state,
          input.amount,
          input.days,
          input.transactionDate ?? today(),
        );
        const budget = input.amount - covered;
        const chosen = input.allocations;
        const deltas = allocationDeltas(
          state,
          chosen ?? {
            essentials: recommended.essentials,
            emergency: recommended.emergency,
            flexible: recommended.flexible,
            ...Object.fromEntries(
              recommended.goals.map((g) => [`goal:${g.id}`, g.amount]),
            ),
          },
          budget,
          true,
        );
        if (
          chosen &&
          (deltas.essentials ?? 0) < recommended.essentials &&
          !input.acknowledge
        )
          throw new DomainError("ACKNOWLEDGE_PLAN", 409);
        const plan: Allocation = {
          ...recommended,
          essentials: deltas.essentials ?? 0,
          emergency: deltas.emergency ?? 0,
          flexible: deltas.flexible ?? 0,
          ...(deltas.unallocated ? { unallocated: deltas.unallocated } : {}),
          ...(covered ? { covered } : {}),
          total: input.amount,
          shortfall: Math.max(
            0,
            recommended.essentialNeed - (deltas.essentials ?? 0),
          ),
          goals: chosen
            ? recommended.goals.map((g) => ({
                ...g,
                amount: deltas[`goal:${g.id}`] ?? 0,
              }))
            : recommended.goals,
        };
        applyDeltas(state, { ...deltas, uncovered: covered });
        if ((input.transactionDate ?? today()) === today())
          db.prepare(
            "INSERT INTO planning_windows VALUES (?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET start_date=excluded.start_date,end_date=excluded.end_date,days=excluded.days",
          ).run(req.userId!, context.start, context.end, input.days);
        return {
          source: input.source,
          amount: input.amount,
          plan,
          recommendation: recommended,
          context,
          snapshotRevision: state.revision + 1,
        };
      }),
    );
  });
  app.post("/api/simulations", (req: SessionRequest, res) => {
    const input = z
      .object({
        amount: amount,
        days: z.number().int().min(1).max(365),
        monthlyEssentials: amount.optional(),
      })
      .strict()
      .parse(req.body);
    const state = load(req.userId!);
    const scenario = {
      ...state,
      profile: {
        ...state.profile,
        monthlyEssentials:
          input.monthlyEssentials ?? state.profile.monthlyEssentials,
      },
    };
    const { plan } = incomeRecommendation(
      db,
      req.userId!,
      scenario,
      input.amount,
      input.days,
    );
    res.json({
      plan,
      explanation: explain(plan, res.locals.locale),
      readOnly: true,
    });
  });
  app.post(
    ["/api/entries/interpret", "/api/entries/interpret-batch"],
    rateLimit({
      windowMs: 60000,
      limit: 10,
      message: { error: { code: "RATE_LIMITED" } },
    }),
    async (req: SessionRequest, res) => {
      const input = z
        .object({
          text: z.string().trim().min(1).max(1000),
          consent: z.literal(true),
          locale: z.enum(["id-ID", "en-US"]).optional(),
        })
        .strict()
        .parse(req.body);
      if (!aiConfigured(config)) {
        res.status(503).json({ error: { code: "AI_UNAVAILABLE" } });
        return;
      }
      try {
        const batch = req.path.endsWith("interpret-batch");
        const interpreted = await (batch ? interpretEntries : interpretEntry)(
          config,
          input.text,
          normalizeLocale(input.locale ?? res.locals.locale),
          load(req.userId!).profile.horizonDays,
        );
        res.json({
          draft: Array.isArray(interpreted) ? interpreted[0] : interpreted,
          ...(Array.isArray(interpreted) ? { drafts: interpreted } : {}),
          requiresConfirmation: true,
        });
      } catch (error) {
        metrics.aiFailures++;
        console.warn("[FinCheck interpretation]", {
          requestId: res.get("X-Request-Id"),
          reason:
            error instanceof QwenError
              ? error.code
              : error instanceof Error
                ? error.name
                : "ProviderError",
          providerStatus: error instanceof QwenError ? error.status : undefined,
        });
        res
          .status(
            error instanceof QwenError &&
              error.code === "INTERPRETATION_UNCLEAR"
              ? 422
              : 503,
          )
          .json({
            error: {
              code:
                error instanceof QwenError &&
                error.code === "INTERPRETATION_UNCLEAR"
                  ? "AI_INTERPRETATION_UNCLEAR"
                  : "AI_UNAVAILABLE",
            },
          });
      }
    },
  );
  const goalDeadline = z.string().refine((v) => v === "" || validDate(v));
  app.post("/api/goals/update", (req: SessionRequest, res) => {
    const input = z
      .object({
        id,
        name: z.string().trim().min(1).max(80),
        target: positive,
        deadline: goalDeadline,
        description: z.string().trim().max(240).optional(),
        allowBelowSaved: z.boolean().optional(),
        priority: z.number().int().min(1).max(3),
        revision: z.number().int().min(0),
        commandId: id,
      })
      .strict()
      .parse(req.body);
    res.json(
      command(req, "goal-update", input.commandId, (state) => {
        if (state.revision !== input.revision)
          throw new HttpError(
            409,
            "Data berubah. Muat ulang sebelum menyimpan.",
          );
        const goal = state.goals.find((g) => g.id === input.id);
        if (!goal || goal.status === "deleted")
          throw new HttpError(404, "Tujuan tidak ditemukan.");
        if (input.target < goal.saved && !input.allowBelowSaved) {
          throw new HttpError(
            400,
            "Target tidak boleh lebih kecil dari dana yang sudah terkumpul.",
          );
        }
        Object.assign(goal, {
          name: input.name,
          target: input.target,
          deadline: input.deadline,
          priority: input.priority,
          description: input.description ?? goal.description,
        });
        return goal;
      }),
    );
  });
  app.post("/api/goals", (req: SessionRequest, res) => {
    const input = z
      .object({
        name: z.string().trim().min(1).max(80),
        target: positive,
        deadline: goalDeadline.refine((v) => !v || v >= today()),
        description: z.string().trim().max(240).optional(),
        revision: z.number().int().min(0).optional(),
        priority: z.number().int().min(1).max(3),
        commandId: id,
      })
      .strict()
      .parse(req.body);
    res.status(201).json(
      command(req, "goal", input.commandId, (state) => {
        if (input.revision !== undefined && input.revision !== state.revision)
          throw new DomainError("STALE_STATE", 409);
        if (state.goals.filter((g) => g.status !== "deleted").length >= 30)
          throw new HttpError(400, "Maksimal 30 tujuan.");
        const goal = {
          id: randomUUID(),
          name: input.name,
          target: input.target,
          saved: 0,
          deadline: input.deadline,
          priority: input.priority,
          ...(input.description === undefined
            ? {}
            : { description: input.description }),
        };
        state.goals.push(goal);
        return goal;
      }),
    );
  });
  const revision = z.number().int().min(0);
  function assertRevision(state: State, expected: number) {
    if (state.revision !== expected) throw new DomainError("STALE_STATE", 409);
  }
  app.get("/api/allocations", (req: SessionRequest, res) => {
    const state = load(req.userId!);
    res.json({
      ...currentAllocation(db, req.userId!, state),
      revision: state.revision,
    });
  });
  app.post("/api/allocations", (req: SessionRequest, res) => {
    const input = z
      .object({
        amounts: allocationAmounts,
        revision,
        commandId: id,
        acknowledge: z.boolean(),
        cover: amount.optional(),
      })
      .strict()
      .parse(req.body);
    res.json(
      command(req, "allocation", input.commandId, (state) => {
        assertRevision(state, input.revision);
        const before = structuredClone(state);
        applyDeltas(state, allocationDeltas(state, input.amounts, 0, false));
        const cover = input.cover ?? 0;
        if (
          cover > (state.uncovered ?? 0) ||
          cover > (state.balances.unallocated ?? 0)
        )
          throw new DomainError("ALLOCATION_EXCEEDS_FUNDS", 409);
        if (cover)
          applyDeltas(state, { unallocated: -cover, uncovered: cover });
        ensureReservations(db, req.userId!, state);
        const warnings = allocationWarnings(db, req.userId!, before, state);
        if (
          !input.acknowledge &&
          (warnings.essentials || warnings.emergency || warnings.goals.length)
        )
          throw new DomainError("ACKNOWLEDGE_PLAN", 409);
        return { current: vector(state), warnings };
      }),
    );
  });
  app.post("/api/goals/status", (req: SessionRequest, res) => {
    const input = z
      .object({
        id,
        status: z.enum(["active", "completed", "archived", "deleted"]),
        revision,
        commandId: id,
      })
      .strict()
      .parse(req.body);
    res.json(
      command(req, "goal-status", input.commandId, (state) => {
        assertRevision(state, input.revision);
        const goal = state.goals.find(
          (g) => g.id === input.id && g.status !== "deleted",
        );
        if (!goal) throw new DomainError("GOAL_NOT_FOUND", 404);
        const released = input.status === "deleted" ? goal.saved : 0;
        if (released)
          applyDeltas(state, {
            [`goal:${goal.id}`]: -released,
            unallocated: released,
          });
        goal.status = input.status;
        return { goal, released };
      }),
    );
  });
  app.post("/api/goals/funds", (req: SessionRequest, res) => {
    const input = z
      .object({
        id,
        amount: positive,
        direction: z.enum(["add", "release"]),
        revision,
        commandId: id,
      })
      .strict()
      .parse(req.body);
    res.json(
      command(req, "goal-funds", input.commandId, (state) => {
        assertRevision(state, input.revision);
        const goal = state.goals.find(
          (g) =>
            g.id === input.id &&
            g.status !== "deleted" &&
            g.status !== "archived",
        );
        if (!goal) throw new DomainError("GOAL_NOT_FOUND", 404);
        const delta = input.direction === "add" ? input.amount : -input.amount;
        if (
          delta >
            Math.max(
              0,
              (state.balances.unallocated ?? 0) - (state.uncovered ?? 0),
            ) ||
          -delta > goal.saved
        )
          throw new DomainError("ALLOCATION_EXCEEDS_FUNDS", 409);
        applyDeltas(state, { [`goal:${goal.id}`]: delta, unallocated: -delta });
        return { goal };
      }),
    );
  });
  const expenseQuote = z
    .object({
      envelope: fundingCategory,
      goalId: id.optional(),
      amount: positive,
    })
    .strict();
  app.post("/api/expenses/preview", (req: SessionRequest, res) => {
    const input = expenseQuote.parse(req.body),
      state = load(req.userId!);
    res.json({
      ...expenseFunding(
        db,
        req.userId!,
        state,
        input.envelope === "goal" ? `goal:${input.goalId}` : input.envelope,
        input.amount,
      ),
      revision: state.revision,
    });
  });
  app.post("/api/movements", (req: SessionRequest, res) => {
    const input = z
      .object({
        envelope: fundingCategory,
        goalId: id.optional(),
        amount: positive,
        note: z.string().trim().max(160),
        transactionDate: z
          .string()
          .refine((v) => validDate(v) && v <= today())
          .optional(),
        category: z
          .enum([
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
            "medical",
            "entertainment",
            "shopping",
            "other",
          ])
          .optional(),
        billInstanceId: z.string().max(80).optional(),
        revision: revision.optional(),
        adaptive: z.boolean().optional(),
        approveProtected: z.boolean().optional(),
        acceptUncovered: z.boolean().optional(),
        commandId: id,
      })
      .strict()
      .parse(req.body);
    res.json(
      command(req, "movement", input.commandId, (state) => {
        if (input.adaptive && !input.billInstanceId) {
          assertRevision(state, input.revision ?? -1);
          if (
            (input.envelope === "emergency" || input.envelope === "goal") &&
            !input.approveProtected
          )
            throw new DomainError("APPROVE_PROTECTED", 409);
          const funding =
            input.envelope === "goal" ? `goal:${input.goalId}` : input.envelope;
          const result = expenseFunding(
            db,
            req.userId!,
            state,
            funding,
            input.amount,
          );
          if (result.uncovered && !input.acceptUncovered)
            throw new DomainError("ACCEPT_UNCOVERED", 409);
          applyDeltas(state, result.deltas);
          return { ...input, funding };
        }
        let reservationUsed = 0;
        if (input.billInstanceId) {
          if (input.envelope !== "essentials")
            throw new DomainError("VALIDATION_ERROR");
          const original = payment(
            db,
            req.userId!,
            input.billInstanceId,
            input.amount,
          );
          reservationUsed = Math.min(original.reserved, input.amount);
        }
        if (input.envelope === "goal") {
          const goal = state.goals.find((g) => g.id === input.goalId);
          if (!goal || goal.status === "deleted" || goal.status === "archived")
            throw new HttpError(404, "Tujuan tidak ditemukan.");
          if (input.amount > goal.saved)
            throw new HttpError(400, "Nominal melebihi dana tujuan.");
          goal.saved -= input.amount;
        } else {
          if (input.amount > (state.balances[input.envelope] ?? 0))
            throw new HttpError(400, "Nominal melebihi saldo amplop.");
          applyDeltas(state, { [input.envelope]: -input.amount });
        }
        return input.billInstanceId ? { ...input, reservationUsed } : input;
      }),
    );
  });
  app.post("/api/lessons", (req: SessionRequest, res) => {
    const input = z
      .object({ lessonId: z.string(), answer: z.number().int(), commandId: id })
      .strict()
      .parse(req.body);
    res.json(
      command(req, "lesson", input.commandId, (state) => {
        const lesson = lessons.find((l) => l.id === input.lessonId);
        if (!lesson) throw new HttpError(404, "Materi tidak ditemukan.");
        if (input.answer !== lesson.answer)
          throw new HttpError(
            400,
            "Belum tepat. Baca kembali materi dan coba lagi.",
          );
        if (!state.completedLessons.includes(lesson.id))
          state.completedLessons.push(lesson.id);
        return { lessonId: lesson.id };
      }),
    );
  });
  app.post(
    "/api/copilot",
    rateLimit({
      windowMs: 60000,
      limit: 10,
      message: { error: "Tunggu sebentar sebelum bertanya lagi." },
    }),
    async (req: SessionRequest, res) => {
      const input = z
        .object({
          question: z.string().trim().min(1).max(1000),
          consent: z.boolean(),
          locale: z.enum(["id-ID", "en-US"]).optional(),
        })
        .strict()
        .parse(req.body);
      if (!input.consent)
        throw new HttpError(
          400,
          "Persetujuan diperlukan sebelum mengirim konteks ke AI.",
        );
      const state = load(req.userId!);
      const recent = transactions(db, req.userId!)
        .filter((row) => row.kind === "income" && !row.voided)
        .at(-1);
      const plan = recent?.plan;
      const locale = normalizeLocale(input.locale ?? res.locals.locale);
      const guide = productAnswer(input.question, locale);
      if (guide) {
        res.json({
          mode: "local",
          answer: guide,
          noticeKey: "productHelpNotice",
        });
        return;
      }
      const learning = learningContext(db, req.userId!, state);
      const next = suggestionReply(
        input.question,
        locale,
        learning.suggestions[0],
        {
          hasHistory: learning.hasHistory,
          shortfall: learning.recentShortfall,
        },
      );
      if (next) {
        res.json({
          mode: "local",
          answer: next.answer,
          links: next.links,
          noticeKey: "suggestionNotice",
        });
        return;
      }
      const fallback = (unavailable = false) => ({
        mode: "local",
        plan,
        answer: plan
          ? explain(plan, locale)
          : financialText("startHere", locale),
        noticeKey: unavailable ? "unavailableNotice" : "localNotice",
        notice: financialText(
          unavailable ? "unavailableNotice" : "localNotice",
          locale,
        ),
      });
      if (!aiConfigured(config)) {
        res.json(fallback());
        return;
      }
      try {
        const latestPlan = plan
          ? { ...plan, goals: plan.goals.map((g) => ({ amount: g.amount })) }
          : null;
        const result = await explainWithQwen(
          config,
          state,
          latestPlan,
          input.question,
          locale,
          userTools(db, req.userId!, state, locale),
        );
        res.json({
          mode: "qwen",
          ...result,
          noticeKey: "aiNotice",
          notice: financialText("aiNotice", locale),
        });
      } catch (error) {
        metrics.aiFailures++;
        console.warn("[FinCheck Qwen]", {
          requestId: res.get("X-Request-Id"),
          reason:
            error instanceof QwenError
              ? error.code
              : error instanceof Error
                ? error.name
                : "ProviderError",
          providerStatus: error instanceof QwenError ? error.status : undefined,
        });
        res.json(fallback(true));
      }
    },
  );
  installV2(app, db, { load, command });
  installEducation(app, db, load);
  app.get("/api/ai/status", async (_req, res) =>
    res.json(await probeProvider(config)),
  );
  app.use("/api", (_req, res) =>
    res.status(404).json({ error: "Endpoint tidak ditemukan." }),
  );
  app.use(
    (
      err: unknown,
      _req: Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      if (err instanceof DomainError) {
        res.status(err.status).json({ error: { code: err.code } });
        return;
      }
      if (err instanceof z.ZodError) {
        res.status(400).json({
          error: {
            code: "VALIDATION_ERROR",
            details: err.issues.map((issue) => ({
              field: issue.path.join("."),
              rule: issue.code,
            })),
          },
        });
        return;
      }
      if (err instanceof HttpError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      if (err instanceof SyntaxError) {
        res.status(400).json({ error: { code: "INVALID_REQUEST_JSON" } });
        return;
      }
      if ((err as { status?: number })?.status === 413) {
        res.status(413).json({ error: { code: "PAYLOAD_TOO_LARGE" } });
        return;
      }
      console.error("[FinCheck API]", {
        requestId: res.get("X-Request-Id"),
        method: _req.method,
        path: _req.path,
        error: err instanceof Error ? err.name : "UnknownError",
      });
      res.status(500).json({ error: { code: "INTERNAL_SERVER_ERROR" } });
    },
  );
  return app;
}
