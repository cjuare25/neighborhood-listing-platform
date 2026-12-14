import { spawn } from "node:child_process";

const child = spawn(process.execPath, [
  "node_modules/next/dist/bin/next",
  "dev",
  "--hostname", "0.0.0.0",
  "--port", "3002",
], {
  stdio: "inherit",
  env: {
    ...process.env,
    NODE_ENV: "development",
    CHAOS_DATABASE_ENABLED: "false",
    SECURITY_HARDENING_ENABLED: "false",
    SECURITY_REDIS_URL: "",
    TRUST_PROXY: "false",
  },
});

child.on("error", () => {
  console.error("Lab 5 application could not start.");
  process.exit(1);
});
child.on("exit", (code) => process.exit(code ?? 0));
process.on("SIGINT", () => child.kill("SIGINT"));
process.on("SIGTERM", () => child.kill("SIGTERM"));
