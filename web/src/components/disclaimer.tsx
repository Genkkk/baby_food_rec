import { SourceBadge } from "./source-badge";

export function MedicalDisclaimer({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <p className="text-[11px] leading-relaxed text-ink-faint">
        Educational guidance, not medical advice. Always check with your
        pediatrician about your baby&apos;s specific needs — especially around
        allergies. In an emergency, call 911 (US) or 999 (UK).
      </p>
    );
  }
  return (
    <div className="card-cozy p-5">
      <p className="label text-ink-soft mb-2">A gentle reminder</p>
      <p className="text-xs leading-relaxed text-ink-soft">
        <strong className="text-ink">TinyTable is educational guidance, not medical advice.</strong>{" "}
        Recommendations follow published public-health guidance —{" "}
        <SourceBadge source="AAP" /> <SourceBadge source="NHS" />{" "}
        <SourceBadge source="FDA" /> <SourceBadge source="WHO" /> — but every
        baby is different. Please confirm choices with your pediatrician,
        especially for babies with eczema, known allergies, or feeding
        difficulties. If you suspect a reaction: stop the food, watch for
        breathing difficulties or widespread hives, and call emergency
        services immediately (911 US / 999 UK). Never delay care waiting for
        an app.
      </p>
    </div>
  );
}
