import { readFileSync } from "node:fs";
import { fromData } from "./from-data.ts";
import type { Kb } from "./from-data.ts";

export { fromData } from "./from-data.ts";
export type { Kb } from "./from-data.ts";

export function load(path = "generated/kb.json"): Kb {
  const data: unknown = JSON.parse(readFileSync(path, "utf8"));
  return fromData(data);
}
