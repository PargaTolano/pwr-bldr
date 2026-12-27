import { createApp } from "./app";
import { appUrlProblem } from "./lib/appUrl";

for (const name of ["DATABASE_URL", "SESSION_SECRET"]) {
  if (!process.env[name]) {
    console.error(`Missing required environment variable ${name}`);
    process.exit(1);
  }
}

const problem = appUrlProblem();
if (problem) {
  console.error(problem);
  process.exit(1);
}

const port = Number(process.env.PORT ?? 3000);
createApp().listen(port, "0.0.0.0", () => console.log(`API listening on ${port}`));
