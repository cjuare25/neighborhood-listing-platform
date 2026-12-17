import { spawn } from "node:child_process";
import { cpSync, existsSync } from "node:fs";

if (existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
}

const server = ".next/standalone/server.js";
if (!existsSync(server)) {
  console.error("Run npm run build before starting the production demo.");
  process.exit(1);
}

const port = process.env.LAB6_PORT ?? "3002";
if (!/^[0-9]{4,5}$/.test(port) || Number(port) > 65535) {
  throw new Error("Invalid local application port.");
}

cpSync(".next/static", ".next/standalone/.next/static", {
  recursive: true,
});
if (existsSync("public")) {
  cpSync("public", ".next/standalone/public", { recursive: true });
}

const codespace = process.env.CODESPACE_NAME;
const domain = process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN
  ?? "app.github.dev";
const frontendUrl = codespace
  ? `https://${codespace}-${port}.${domain}`
  : `http://127.0.0.1:${port}`;

const child = spawn(process.execPath, [server], {
  stdio: "inherit",
  env: {
    ...process.env,
    NODE_ENV: "production",
    HOSTNAME: "0.0.0.0",
    PORT: port,
    FRONTEND_URL: frontendUrl,
    CHAOS_DATABASE_ENABLED: "false",
    SECURITY_HARDENING_ENABLED: "false",
    SECURITY_REDIS_URL: "",
    TRUST_PROXY: "false",
  },
});

child.on("error", () => {
  console.error("Lab 6 production demo could not start.");
  process.exit(1);
});
child.on("exit", (code) => process.exit(code ?? 0));
process.on("SIGINT", () => child.kill("SIGINT"));
process.on("SIGTERM", () => child.kill("SIGTERM"));
