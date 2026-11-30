import { defineConfig } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 4173);

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "evidence/playwright",
  use: { baseURL: `http://localhost:${port}` },
  webServer: {
    command: `npx vite preview --port ${port} --strictPort`,
    port,
    reuseExistingServer: process.env.E2E_REUSE_EXISTING_SERVER === "true",
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
