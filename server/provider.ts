import type { QwenConfig } from "./qwen.ts";
export function providerSettings(env: NodeJS.ProcessEnv): QwenConfig {
  const provider =
    env.QWEN_PROVIDER?.trim() ||
    ((env.QWEN_API_KEY || env.DASHSCOPE_API_KEY)?.trim()
      ? "dashscope"
      : "fallback");
  if (!["ollama", "dashscope", "fallback"].includes(provider))
    throw new Error("QWEN_PROVIDER must be ollama, dashscope or fallback.");
  const key = (env.QWEN_API_KEY || env.DASHSCOPE_API_KEY)?.trim();
  const base =
    env.QWEN_BASE_URL?.trim() ||
    (provider === "ollama"
      ? "http://localhost:11434/v1"
      : "https://dashscope-intl.aliyuncs.com/compatible-mode/v1");
  const model =
    env.QWEN_MODEL?.trim() ||
    (provider === "ollama"
      ? "qwen3:4b"
      : env.QWEN_PROVIDER === "dashscope"
        ? ""
        : "qwen-plus");
  if (provider === "dashscope" && (!key || !model))
    throw new Error(
      "DashScope requires QWEN_API_KEY and a workspace-supported QWEN_MODEL. Set QWEN_PROVIDER=fallback to run without inference.",
    );
  if (provider !== "fallback") validateProviderEndpoint(provider, base);
  return {
    qwenProvider: provider as "ollama" | "dashscope" | "fallback",
    qwenKey: provider === "ollama" ? key || "ollama" : key,
    qwenBase: base.replace(/\/$/, ""),
    qwenModel: model,
  };
}
export function validateProviderEndpoint(provider: string, base: string) {
  const u = new URL(base);
  if (u.username || u.password || u.search || u.hash)
    throw new Error(
      "Qwen endpoint must not include credentials, query parameters or fragments.",
    );
  if (provider === "ollama") {
    if (
      u.protocol !== "http:" ||
      !["localhost", "127.0.0.1", "[::1]"].includes(u.hostname) ||
      u.pathname.replace(/\/$/, "") !== "/v1"
    )
      throw new Error(
        "Ollama must use a loopback HTTP /v1 endpoint. Secure remote inference requires a separate reviewed configuration.",
      );
  } else if (
    u.protocol !== "https:" ||
    u.port ||
    !(
      [
        "dashscope-intl.aliyuncs.com",
        "dashscope.aliyuncs.com",
        "dashscope-us.aliyuncs.com",
      ].includes(u.hostname) ||
      /^[a-zA-Z0-9-]+\.(ap-southeast-1|us-east-1|cn-beijing|cn-hongkong|ap-northeast-1)\.maas\.aliyuncs\.com$/.test(
        u.hostname,
      )
    ) ||
    u.pathname.replace(/\/$/, "") !== "/compatible-mode/v1"
  )
    throw new Error(
      "DashScope requires an official regional or workspace HTTPS /compatible-mode/v1 endpoint.",
    );
}
export const aiConfigured = (config: QwenConfig) =>
  config.qwenProvider !== "fallback" &&
  (config.qwenProvider === "ollama" || !!config.qwenKey);
export async function probeProvider(config: QwenConfig) {
  if (!aiConfigured(config))
    return {
      configured: false,
      reachable: false,
      model: config.qwenModel ?? null,
      reason: "not_configured",
    };
  try {
    const response = await (config.providerFetch ?? fetch)(
      config.qwenBase + "/models",
      {
        headers: { Authorization: "Bearer " + (config.qwenKey ?? "ollama") },
        signal: AbortSignal.timeout(4000),
      },
    );
    if (!response.ok)
      return {
        configured: true,
        reachable: false,
        model: config.qwenModel,
        reason: "http_" + response.status,
      };
    const body = await response.json();
    const found =
      Array.isArray(body.data) &&
      body.data.some((m: any) => m.id === config.qwenModel);
    return {
      configured: true,
      reachable: true,
      model: config.qwenModel,
      modelListed: found,
      inferenceVerified: false,
    };
  } catch {
    return {
      configured: true,
      reachable: false,
      model: config.qwenModel,
      reason: "connection_failed",
      inferenceVerified: false,
    };
  }
}
