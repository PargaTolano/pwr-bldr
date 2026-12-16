import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export default function setup() {
  const url =
    process.env.DATABASE_URL_TEST ?? "postgresql://pwr:pwr@localhost:5432/pwr_bldr_test";
  // Creates the test database if needed and applies every migration.
  execSync("pnpm exec prisma migrate deploy", {
    cwd: fileURLToPath(new URL("../../..", import.meta.url)),
    env: { ...process.env, DATABASE_URL: url },
    stdio: "pipe",
  });
}
