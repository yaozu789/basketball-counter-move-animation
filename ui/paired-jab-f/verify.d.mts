export function verify(fixture: unknown): {
  failures: string[];
  metrics: Record<string, number> | null;
  legality: string;
};
