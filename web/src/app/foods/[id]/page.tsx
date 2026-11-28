import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/ds";
import { faqJsonLd } from "@/components/landing/faq";
import { Logo } from "@/components/shell/logo";
import { FOODS } from "@/data/foods";
import { FoodGuide } from "./food-guide";
import { foodById, foodFaqs, metaFor } from "./_lib";

/**
 * Programmatic food guides (TT-19): one static page per food (SSG over the
 * food database), each carrying the engine's age-band verdicts, the choking
 * shape rule, nutrition, related recipes, a per-food canonical URL and
 * FAQPage JSON-LD. Public page: its own light header (logo home + one CTA
 * to onboarding), no app chrome.
 */

interface FoodPageProps {
  params: Promise<{ id: string }>;
}

export function generateStaticParams(): { id: string }[] {
  return FOODS.map((food) => ({ id: food.id }));
}

export async function generateMetadata({ params }: FoodPageProps): Promise<Metadata> {
  const { id } = await params;
  const food = foodById(id);
  if (!food) return {};
  const meta = metaFor(food);
  return {
    title: meta.title,
    description: meta.description,
    alternates: { canonical: "/foods/" + food.id },
  };
}

export default async function FoodPage({ params }: FoodPageProps) {
  const { id } = await params;
  const food = foodById(id);
  if (!food) notFound();

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between gap-3 px-5">
          <Link href="/" aria-label="TinyTable home" className="-ml-1 inline-flex min-h-11 items-center rounded-full px-1">
            <Logo />
          </Link>
          <ButtonLink href="/onboarding" size="sm">
            Get a plan
          </ButtonLink>
        </div>
      </header>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faqJsonLd(foodFaqs(food)) }} />
      <div className="mx-auto w-full max-w-3xl px-5 pb-16 pt-6 md:pt-10">
        <FoodGuide food={food} />
      </div>
      <footer className="border-t border-hairline">
        <p className="t-footnote mx-auto max-w-3xl px-5 py-8 text-fg-subtle">
          TinyTable offers educational information, not medical advice. Always check with your pediatrician, especially
          for allergies and feeding concerns.{" "}
          <Link href="/privacy" className="whitespace-nowrap font-semibold text-fg-muted underline underline-offset-2">
            Privacy policy
          </Link>
        </p>
      </footer>
    </div>
  );
}
