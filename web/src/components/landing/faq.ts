/**
 * Landing FAQ (TT-18): the questions a skeptical first-time visitor
 * asks, answered in one sourced line each. Rendered on the page and emitted
 * as FAQPage JSON-LD from the server wrapper for search engines.
 */

export interface FaqEntry {
  question: string;
  answer: string;
}

export const LANDING_FAQS: FaqEntry[] = [
  {
    question: "When can my baby start solids?",
    answer:
      "Most babies are ready around 6 months, and never before 4, once they can sit with support, hold their head up and reach for food (AAP · WHO).",
  },
  {
    question: "How are recipes picked?",
    answer:
      "Recipes come from trusted public-health sources: NHS Best Start in Life, First Steps Nutrition Trust, US university extension programs and the AAP. Pediatric safety rules keep only what suits your baby's age, allergies and diet, and each day's meals are picked at random from what's left, so the week stays varied.",
  },
  {
    question: "Is it free?",
    answer:
      "Yes. Every feature is free for everyone, with no account and no ads. We only count anonymous app usage to learn which features help.",
  },
  {
    question: "Is TinyTable medical advice?",
    answer:
      "No. TinyTable offers educational information and meal ideas, screened against public pediatric guidance. Always check with your pediatrician, especially for allergies and feeding concerns.",
  },
  {
    question: "Where is my baby's data stored?",
    answer:
      "On your phone. There is no account: your baby's profile, plan and journal stay in this browser's local storage, and nothing about your baby is sent to a server.",
  },
];

/** FAQPage JSON-LD for any list of Q&As (shared with the food guides). */
export function faqJsonLd(faqs: FaqEntry[]): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  });
}
