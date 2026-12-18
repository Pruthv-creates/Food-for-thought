import fs from "node:fs";
import path from "node:path";
import { generateSyntheticDataset, writeSyntheticOutputs } from "./generate-synthetic";

async function main() {
  const ds = generateSyntheticDataset();
  writeSyntheticOutputs(ds);
  console.log(`Synthetic seed files refreshed (hash ${ds.hash.slice(0, 12)}).`);

  const dbUrl = process.env.DATABASE_URL;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const migrationPath = path.resolve(process.cwd(), "supabase/migrations/0001_init.sql");
  const seedPath = path.resolve(process.cwd(), "supabase/seed.sql");

  if (!dbUrl && !supabaseUrl) {
    console.log(
      "DB_MODE=memory active (no DATABASE_URL or NEXT_PUBLIC_SUPABASE_URL set). Generated supabase/migrations/0001_init.sql and supabase/seed.sql ready to apply when Supabase env vars are configured.",
    );
    return;
  }

  if (dbUrl) {
    const { execSync } = await import("node:child_process");
    execSync(`psql "${dbUrl}" -v ON_ERROR_STOP=1 -f "${migrationPath}"`, { stdio: "inherit" });
    execSync(`psql "${dbUrl}" -v ON_ERROR_STOP=1 -f "${seedPath}"`, { stdio: "inherit" });
    console.log("Applied migration and seed to Postgres via DATABASE_URL.");
    return;
  }

  console.log(
    `Supabase URL detected (${supabaseUrl}). Apply ${path.relative(process.cwd(), migrationPath)} and ${path.relative(process.cwd(), seedPath)} via Supabase CLI (\`supabase db reset\`) or set DATABASE_URL for psql.`,
  );
  // Ensure files exist and are readable
  fs.accessSync(migrationPath, fs.constants.R_OK);
  fs.accessSync(seedPath, fs.constants.R_OK);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
