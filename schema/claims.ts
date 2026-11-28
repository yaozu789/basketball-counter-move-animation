import { z } from "zod";
import { ClaimId } from "./records.ts";

export const SourceKind = z.enum([
  "primary_video",
  "coaching_article",
  "rulebook",
  "interview",
  "profile",
  "ai_summary",
]);
// profile and ai_summary never count toward sourced (brief v8, DECISIONS R14).
export const COUNTABLE_KINDS: readonly z.infer<typeof SourceKind>[] = [
  "primary_video",
  "coaching_article",
  "rulebook",
  "interview",
];
export const ReadAs = z.enum([
  "article_text",
  "rulebook_text",
  "captions",
  "transcript_pasted",
  "not_read",
]);

// counts: false marks a source that doesn't add independent support (same text, same site).
export const Source = z
  .strictObject({
    url: z.url(),
    kind: SourceKind,
    accessed: z.iso.date(),
    read: ReadAs,
    counts: z.boolean().default(true),
    note: z.string().max(300).optional(),
  })
  .refine(
    (s) => s.counts || s.note !== undefined,
    "a source with counts: false needs a note saying why",
  );
export type Source = z.infer<typeof Source>;

export const Agreement = z.enum(["consistent", "single_source", "conflicting", "unread"]);

export const Claim = z.strictObject({
  id: ClaimId,
  claim: z.string().min(1).max(300),
  sources: z.array(Source).min(1),
  agreement: Agreement,
  conflict: z.string().max(400).optional(),
  gap: z.string().max(400).optional(),
  tension: z.string().max(400).optional(),
});
export type Claim = z.infer<typeof Claim>;
export const ClaimsFile = z.array(Claim);

// A source counts when it was read and its kind counts. Same URL counts once.
export function countableSources(claim: Claim): string[] {
  const urls = claim.sources
    .filter((s) => s.counts && s.read !== "not_read" && COUNTABLE_KINDS.includes(s.kind))
    .map((s) => s.url);
  return [...new Set(urls)];
}

export function expectedAgreement(claim: Claim): z.infer<typeof Agreement> {
  const n = countableSources(claim).length;
  return n === 0 ? "unread" : n === 1 ? "single_source" : "consistent";
}

// DECISIONS Y-2: one read, countable source is enough; conflicting claims never qualify.
export function qualifies(claim: Claim): boolean {
  return claim.agreement !== "conflicting" && countableSources(claim).length >= 1;
}
