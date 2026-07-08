/**
 * Calendar-correct month count between `birthDate` (YYYY-MM-DD) and today.
 *
 * Day-of-month is respected: if today's day hasn't reached the birth day yet,
 * subtract one so "8 months + 5 days" reads as 8, "8 months + 0 days" reads as
 * 8, and "8 months - 1 day" reads as 7. Returns 0 for future dates (defensive).
 *
 * Returns `null` when `birthDate` is empty or not a real calendar date in
 * YYYY-MM-DD form (regex + round-trip guard against rollover like Feb 30),
 * so callers can render a placeholder badge without a separate validity check.
 *
 * Shared by `create-baby-form` (live badge while entering a new birth date)
 * and `profile-edit`'s 基础信息 section (badge recomputes from the DRAFT
 * birth_date before save). Previously each form kept its own inline copy.
 */
export function ageMonths(birthDate: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  if (!m) return null;
  const birth = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  // Guard against rollover (e.g. Feb 30 → Mar 2): round-trip must match.
  if (
    birth.getFullYear() !== Number(m[1]) ||
    birth.getMonth() + 1 !== Number(m[2]) ||
    birth.getDate() !== Number(m[3])
  ) {
    return null;
  }
  const now = new Date();
  let months =
    (now.getFullYear() - birth.getFullYear()) * 12 +
    (now.getMonth() - birth.getMonth());
  if (now.getDate() < birth.getDate()) months -= 1;
  return Math.max(months, 0);
}
