import express, { type Request } from "express";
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
import { explainWithQwen, interpretEntry, QwenError } from "./qwen.ts";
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
type State = Snapshot & {
  onboarded: boolean;
  revision: number;
  completedLessons: string[];
};
type SessionRequest = Request & { userId?: string };
type Config = {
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
  app.get("/api/health", (_req, res) =>
    res.json({ application: "fincheck", status: "ok" }),
  );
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
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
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
  app.get("/api/state", (req: SessionRequest, res) =>
    res.json({
      ...load(req.userId!),
      events: events(req.userId!),
      aiAvailable: !!config.qwenKey,
      accountId: req.userId!,
      locale:
        (
          db
            .prepare("SELECT locale FROM preferences WHERE user_id=?")
            .get(req.userId!) as { locale: string } | undefined
        )?.locale ?? "id-ID",
    }),
  );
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
      if (existing) {
        if (existing.kind !== kind)
          throw new HttpError(409, "ID permintaan sudah digunakan.");
        db.exec("COMMIT");
        return { duplicate: true, payload: JSON.parse(existing.payload) };
      }
      const state = load(req.userId!);
      const payload = mutate(state);
      save(req.userId!, state);
      db.prepare("INSERT INTO events VALUES (?,?,?,?,?,?)").run(
        randomUUID(),
        req.userId!,
        kind,
        JSON.stringify(payload),
        new Date().toISOString(),
        commandId,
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
        if (state.onboarded && input.initialEmergency !== undefined)
          throw new HttpError(400, "Saldo awal hanya dapat diisi saat mulai.");
        state.profile = input.profile;
        if (!state.onboarded)
          state.balances.emergency = input.initialEmergency ?? 0;
        state.onboarded = true;
        return { profile: input.profile };
      }),
    );
  });
  const incomeSchema = z
    .object({
      amount: positive,
      days: z.number().int().min(1).max(365),
      source: z.string().trim().min(1).max(80),
    })
    .strict();
  app.post("/api/income/preview", (req: SessionRequest, res) => {
    const input = incomeSchema.parse(req.body);
    const state = load(req.userId!);
    if (!state.onboarded)
      throw new HttpError(400, "Lengkapi profil terlebih dahulu.");
    const plan = allocate(state, input.amount, input.days);
    res.json({
      plan,
      explanation: explain(plan, res.locals.locale),
      revision: state.revision,
    });
  });
  app.post("/api/income/confirm", (req: SessionRequest, res) => {
    const input = incomeSchema
      .extend({ revision: z.number().int().min(0), commandId: id })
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
        const plan = allocate(state, input.amount, input.days);
        state.balances.essentials += plan.essentials;
        state.balances.emergency += plan.emergency;
        state.balances.flexible += plan.flexible;
        for (const g of plan.goals)
          state.goals.find((goal) => goal.id === g.id)!.saved += g.amount;
        Object.values(state.balances).forEach((v) => {
          if (v > MAX_MONEY)
            throw new HttpError(400, "Saldo melebihi batas aplikasi.");
        });
        return { source: input.source, amount: input.amount, plan };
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
    const plan = allocate(scenario, input.amount, input.days);
    res.json({
      plan,
      explanation: explain(plan, res.locals.locale),
      readOnly: true,
    });
  });
  app.post(
    "/api/entries/interpret",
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
      if (!config.qwenKey) {
        res.status(503).json({ error: { code: "AI_UNAVAILABLE" } });
        return;
      }
      try {
        const draft = await interpretEntry(
          config,
          input.text,
          normalizeLocale(input.locale ?? res.locals.locale),
          load(req.userId!).profile.horizonDays,
        );
        res.json({ draft, requiresConfirmation: true });
      } catch (error) {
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
  app.post("/api/goals/update", (req: SessionRequest, res) => {
    const input = z
      .object({
        id,
        name: z.string().trim().min(1).max(80),
        target: positive,
        deadline: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .refine(
            (v) =>
              Number.isFinite(Date.parse(v)) &&
              new Date(v).toISOString().slice(0, 10) === v,
          ),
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
        if (!goal) throw new HttpError(404, "Tujuan tidak ditemukan.");
        if (input.target < goal.saved) {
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
        deadline: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .refine(
            (v) =>
              Number.isFinite(Date.parse(v)) &&
              new Date(v).toISOString().slice(0, 10) === v &&
              v >= new Date().toISOString().slice(0, 10),
            "Tanggal tujuan harus hari ini atau setelahnya.",
          ),
        priority: z.number().int().min(1).max(3),
        commandId: id,
      })
      .strict()
      .parse(req.body);
    res.status(201).json(
      command(req, "goal", input.commandId, (state) => {
        if (state.goals.length >= 30)
          throw new HttpError(400, "Maksimal 30 tujuan.");
        const goal = {
          id: randomUUID(),
          name: input.name,
          target: input.target,
          saved: 0,
          deadline: input.deadline,
          priority: input.priority,
        };
        state.goals.push(goal);
        return goal;
      }),
    );
  });
  app.post("/api/movements", (req: SessionRequest, res) => {
    const input = z
      .object({
        envelope: z.enum(["essentials", "emergency", "flexible", "goal"]),
        goalId: id.optional(),
        amount: positive,
        note: z.string().trim().min(1).max(160),
        commandId: id,
      })
      .strict()
      .parse(req.body);
    res.json(
      command(req, "movement", input.commandId, (state) => {
        if (input.envelope === "goal") {
          const goal = state.goals.find((g) => g.id === input.goalId);
          if (!goal) throw new HttpError(404, "Tujuan tidak ditemukan.");
          if (input.amount > goal.saved)
            throw new HttpError(400, "Nominal melebihi dana tujuan.");
          goal.saved -= input.amount;
        } else {
          if (input.amount > state.balances[input.envelope])
            throw new HttpError(400, "Nominal melebihi saldo amplop.");
          state.balances[input.envelope] -= input.amount;
        }
        return input;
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
      const recent = events(req.userId!).find((e) => e.kind === "income");
      const plan = recent?.payload.plan as Allocation | undefined;
      const locale = normalizeLocale(input.locale ?? res.locals.locale);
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
      if (!config.qwenKey) {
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
        );
        res.json({
          mode: "qwen",
          ...result,
          noticeKey: "aiNotice",
          notice: financialText("aiNotice", locale),
        });
      } catch (error) {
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
