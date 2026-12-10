import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'sqlite',
  schema: [
    './src/core/database/schema/database.schema.ts',
    './src/core/database/schema/database-identity.schema.ts',
  ],
  out: './src/core/database/migrations/generated',
  breakpoints: true,
});
