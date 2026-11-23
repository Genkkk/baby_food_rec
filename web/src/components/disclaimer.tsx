import { SourceBadge } from "./source-badge"; export function MedicalDisclaimer({ compact = false }: { compact?: boolean }) { if (compact) { return (
      <p className="text-[12px] leading-relaxed text-ink-faint"> Educational guidance, not medical advice. Check with your pediatrician about your baby&apos;s specific needs, especially around allergies. In an emergency call 911 (US) or 999 (UK). </p>
    );
  } return (
    <div className="card-flat p-4">
      <p className="text-[13px] leading-relaxed text-ink-soft">
        <strong className="font-semibold text-ink">TinyTable is educational guidance, not medical advice.</strong>{" "} Recommendations follow published public-health guidance (
        <SourceBadge source="AAP" /> <SourceBadge source="NHS" /> <SourceBadge source="FDA" />{" "}
        <SourceBadge source="WHO" />), but every baby is different. Confirm choices with your pediatrician, especially for babies with eczema, known allergies, or feeding difficulties. If you suspect a reaction, stop the food, watch for breathing difficulties or widespread hives, and call emergency services immediately
        (911 US, 999 UK). Never delay care for an app. </p> </div>
  );
}
