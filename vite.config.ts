import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { ports } from "./shared/config.ts";
export default defineConfig(() => {
  // The launcher loads .env once and injects resolved ports into both services.
  // Reading Vite-only mode files here would let the proxy diverge from the API.
  const { apiPort, webPort } = ports(process.env);
  return {
    plugins: [react()],
    server: {
      host: "127.0.0.1",
      port: webPort,
      strictPort: true,
      proxy: {
        "/api": {
          target: `http://127.0.0.1:${apiPort}`,
          configure(proxy) {
            proxy.on("error", (_error, _request, response) => {
              if ("writeHead" in response && !response.headersSent) {
                response.writeHead(502, {
                  "Content-Type": "application/json; charset=utf-8",
                  "Cache-Control": "no-store",
                });
                response.end(
                  JSON.stringify({
                    success: false,
                    error: {
                      code: "BACKEND_UNAVAILABLE",
                      message:
                        "FinCheck API is unavailable. Check the backend startup logs.",
                    },
                  }),
                );
              }
            });
          },
        },
      },
    },
  };
});
