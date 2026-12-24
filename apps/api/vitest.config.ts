import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "vitest/config";

const databaseUrl =
  process.env.DATABASE_URL_TEST ?? "postgresql://pwr:pwr@localhost:5432/pwr_bldr_test";
const exerciseDir = join(tmpdir(), "pwr-bldr-test-exercises");
const uploadsDir = join(tmpdir(), "pwr-bldr-test-uploads");
mkdirSync(join(exerciseDir, "exercises", "Barbell_Squat"), { recursive: true });
writeFileSync(join(exerciseDir, "exercises", "Barbell_Squat", "0.jpg"), "fake-jpeg");

export default defineConfig({
  test: {
    fileParallelism: false,
    globalSetup: "./tests/globalSetup.ts",
    env: {
      DATABASE_URL: databaseUrl,
      SESSION_SECRET: "test-secret",
      EXERCISE_DATA_DIR: exerciseDir,
      UPLOADS_DIR: uploadsDir,
      NODE_ENV: "test",
      // Tests never call the real breach service: an unreachable one accepts every password.
      BREACH_CHECK_URL: "http://127.0.0.1:1/range/",
    },
  },
});
