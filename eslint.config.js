import tseslint from "typescript-eslint";

// Banned patterns from the brief. Each rule here has a test in tests/lint/banned.test.ts.
const MAX_COMMENT_LINES = 2;
const MAX_COMMENT_CHARS = 160;

const local = {
  rules: {
    "max-comment": {
      meta: { type: "suggestion", schema: [] },
      create(context) {
        return {
          Program() {
            for (const c of context.sourceCode.getAllComments()) {
              const lines = c.value
                .split("\n")
                .filter((l) => l.trim().replace(/^\*/, "").trim() !== "");
              if (lines.length > MAX_COMMENT_LINES || c.value.length > MAX_COMMENT_CHARS) {
                context.report({
                  loc: c.loc,
                  message: "Comment too long: basketball explanations belong in knowledge records.",
                });
              }
            }
          },
        };
      },
    },
  },
};

const timers = ["setTimeout", "setInterval", "requestAnimationFrame"].map((name) => ({
  name,
  message: "One timeline clock drives all motion: only render/clock.ts may use timers.",
}));
const sideWords = /\b(offense|defense|attacker|defender)\b/i;

export default tseslint.config(
  { ignores: ["node_modules/", "dist/", "generated/", "evidence/", "tests/fixtures/"] },
  ...tseslint.configs.recommended,
  {
    plugins: { local },
    rules: {
      "local/max-comment": "error",
      "no-restricted-globals": ["error", ...timers],
      "no-restricted-properties": [
        "error",
        ...timers.map((t) => ({ object: "window", property: t.name, message: t.message })),
        {
          object: "Math",
          property: "random",
          message: "Seeded randomness only: use engine/rng.ts.",
        },
      ],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["three/examples/jsm/loaders/*"], message: "No external 3D assets in v0." },
          ],
        },
      ],
    },
  },
  {
    files: ["render/clock.ts"],
    rules: { "no-restricted-globals": "off", "no-restricted-properties": "off" },
  },
  { files: ["engine/rng.ts"], rules: { "no-restricted-properties": "off" } },
  {
    files: ["render/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/knowledge/**", "**/schema/**", "**/tools/**", "yaml", "zod"],
              message: "render/ reads timelines only.",
            },
            { group: ["three/examples/jsm/loaders/*"], message: "No external 3D assets in v0." },
          ],
        },
      ],
    },
  },
  {
    files: ["render/provider-types.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "**/knowledge/**",
                "../schema/*",
                "!../schema/vnext",
                "../schema/vnext/*",
                "!../schema/vnext/contract.ts",
                "**/tools/**",
                "yaml",
                "zod",
              ],
              message: "render/ reads timelines only, except the vNext contract types.",
            },
            {
              group: ["../schema/vnext/contract.ts", "**/schema/vnext/contract.ts"],
              allowTypeImports: true,
              message:
                "Value imports from the vNext contract are banned; type-only imports allowed.",
            },
            { group: ["three/examples/jsm/loaders/*"], message: "No external 3D assets in v0." },
          ],
        },
      ],
    },
  },
  {
    files: ["engine/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/render/**", "**/ui/**"],
              message: "engine/ must not depend on render/ or ui/.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["engine/**", "render/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: `Literal[value=${sideWords}]`,
          message: "No hardcoded sides: use roles and player ids.",
        },
        {
          selector: `Identifier[name=${sideWords}]`,
          message: "No hardcoded sides: use roles and player ids.",
        },
      ],
    },
  },
  {
    files: ["engine/**", "ui/**"],
    rules: {
      "id-denylist": [
        "error",
        "best",
        "bestMove",
        "recommended",
        "recommend",
        "rank",
        "ranking",
        "correct",
      ],
    },
  },
);
