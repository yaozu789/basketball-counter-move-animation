import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const eslint = new ESLint({ cwd: process.cwd() });

async function rulesHit(code: string, filePath: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).map((m) => m.ruleId ?? "parse");
}

// Each banned pattern must fail where it's banned and pass where it's allowed.
const cases: { name: string; code: string; banned: string; allowed?: string; rule: string }[] = [
  {
    name: "timers",
    code: "setTimeout(() => 0, 1);\n",
    banned: "ui/x.ts",
    allowed: "render/clock.ts",
    rule: "no-restricted-globals",
  },
  {
    name: "rAF",
    code: "requestAnimationFrame(() => 0);\n",
    banned: "render/scene.ts",
    allowed: "render/clock.ts",
    rule: "no-restricted-globals",
  },
  {
    name: "Math.random",
    code: "export const r = Math.random();\n",
    banned: "engine/step.ts",
    allowed: "engine/rng.ts",
    rule: "no-restricted-properties",
  },
  {
    name: "render reads knowledge",
    code: 'import "../schema/index.ts";\n',
    banned: "render/a.ts",
    rule: "no-restricted-imports",
  },
  {
    name: "provider-types schema index",
    code: 'import "../schema/index.ts";\n',
    banned: "render/provider-types.ts",
    rule: "no-restricted-imports",
  },
  {
    name: "provider-types vnext contract type",
    code: 'import type { ProviderFrame } from "../schema/vnext/contract.ts";\nexport type P = ProviderFrame;\n',
    banned: "render/scene.ts",
    allowed: "render/provider-types.ts",
    rule: "no-restricted-imports",
  },
  {
    name: "provider-types vnext contract value import",
    code: 'import { MotionClip } from "../schema/vnext/contract.ts";\nexport const m = MotionClip;\n',
    banned: "render/provider-types.ts",
    rule: "no-restricted-imports",
  },
  {
    name: "provider-types vnext contract value re-export",
    code: 'export { MotionClip } from "../schema/vnext/contract.ts";\n',
    banned: "render/provider-types.ts",
    rule: "no-restricted-imports",
  },
  {
    name: "engine reads ui",
    code: 'import "../ui/main.ts";\n',
    banned: "engine/a.ts",
    rule: "no-restricted-imports",
  },
  {
    name: "3D loaders",
    code: 'import "three/examples/jsm/loaders/GLTFLoader.js";\n',
    banned: "render/a.ts",
    rule: "no-restricted-imports",
  },
  {
    name: "hardcoded sides",
    code: 'export const s = "defense";\n',
    banned: "engine/a.ts",
    allowed: "ui/labels.ts",
    rule: "no-restricted-syntax",
  },
  {
    name: "best move",
    code: "export const best = 1;\n",
    banned: "engine/a.ts",
    rule: "id-denylist",
  },
  {
    name: "long comments",
    code: "// one\n// two\n/* three\nfour\nfive */\nexport {};\n",
    banned: "tools/a.ts",
    rule: "local/max-comment",
  },
];

describe("banned patterns", () => {
  for (const c of cases) {
    it(`${c.name}: rejected in ${c.banned}`, async () => {
      expect(await rulesHit(c.code, c.banned)).toContain(c.rule);
    });
    if (c.allowed !== undefined) {
      it(`${c.name}: allowed in ${c.allowed}`, async () => {
        expect(await rulesHit(c.code, c.allowed!)).not.toContain(c.rule);
      });
    }
  }
});
