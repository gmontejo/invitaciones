import { defineConfig } from "drizzle-kit";

import { requireEnv } from "./scripts/load-env";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: requireEnv("DATABASE_URL"),
  },
  casing: "snake_case",
  verbose: true,
  strict: true,
});
