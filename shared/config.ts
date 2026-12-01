export function ports(
  env: Record<string, string | undefined>,
  distinct = true,
) {
  const parse = (name: string, fallback: number) => {
    const value = env[name]?.trim() || String(fallback);
    if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 65535)
      throw new Error(`${name} must be an integer between 1 and 65535.`);
    return Number(value);
  };
  const apiPort = parse("PORT", 3001),
    webPort = parse("FRONTEND_PORT", 5173);
  if (distinct && apiPort === webPort)
    throw new Error("PORT and FRONTEND_PORT must be different.");
  return { apiPort, webPort };
}
