export type Severity = "error" | "warning";

export interface Finding {
  validator: string;
  severity: Severity;
  record: string | null;
  file: string | null;
  line: number | null;
  message: string;
}

export interface Located {
  file: string;
  line: number;
}
