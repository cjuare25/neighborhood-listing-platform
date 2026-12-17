import { spawn } from "node:child_process";

const codespace = process.env.CODESPACE_NAME;
const domain = process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN
  ?? "app.github.dev";
const frontendUrl = codespace
  ? `https://${codespace}-3002.${domain}`
  : "http://127.0.0.1:3002";

const child = spawn(process.execPath, [
  "node_modules/next/dist/bin/next",
  "dev",
  "--webpack",
  "--hostname", "0.0.0.0",
  "--port", "3002",
], {
  stdio: "inherit",
  env: {
    ...process.env,
    NODE_ENV: "development",
    FRONTEND_URL: frontendUrl,
    CHAOS_DATABASE_ENABLED: "false",
    SECURITY_HARDENING_ENABLED: "false",
    SECURITY_REDIS_URL: "",
    TRUST_PROXY: "false",
  },
});

child.on("error", () => {
  console.error("Lab 6 application could not start.");
  process.exit(1);
});
child.on("exit", (code) => process.exit(code ?? 0));
process.on("SIGINT", () => child.kill("SIGINT"));
process.on("SIGTERM", () => child.kill("SIGTERM"));
