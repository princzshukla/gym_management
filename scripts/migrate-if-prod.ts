import { spawnSync } from "node:child_process";

const shouldMigrate =
  process.env.VERCEL_ENV === "production" || process.env.MIGRATE_ON_BUILD === "1";

if (shouldMigrate) {
  console.log("Running production database migrations…");
  const result = spawnSync("bun", ["run", "db:migrate"], {
    stdio: "inherit",
    env: process.env,
    shell: process.platform === "win32",
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
} else {
  console.log("Skipping production migrations (VERCEL_ENV is not production).");
}
