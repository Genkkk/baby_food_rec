import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FOODS } from "@/data/foods";
import { Logo } from "@/components/pip/logo";
import { faqJsonLd } from "@/components/landing/faq";
import { FoodGuide } from "./food-guide";
import { foodById, foodFaqs, metaFor } from "./_lib";

/**
 * Programmatic food guides (TT-19): one static page per food (SSG over the
 * 119-food database), each carrying the engine's age-band verdicts, the
 * choking shape rule, nutrition, related recipes, a per-food canonical URL
 * and FAQPage JSON-LD. The one CTA goes to onboarding.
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
    <div className="mx-auto w-full max-w-3xl px-4 pb-16">
      <header className="flex items-center justify-between gap-3 py-4">
        <Link href="/" aria-label="TinyTable home">
          <Logo />
        </Link>
        <Link
          href="/onboarding"
          className="inline-flex min-h-11 items-center rounded-full bg-peach px-4 font-display text-[13px] font-bold text-white shadow-pop transition-colors hover:bg-peach-deep"
        >
          Get a plan
        </Link>
      </header>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: faqJsonLd(foodFaqs(food)) }}
      />
      <FoodGuide food={food} />
      <footer className="mt-8 text-center text-[12px] leading-relaxed text-cocoa-faint">
        TinyTable offers educational information, not medical advice. Always check with your
        pediatrician, especially for allergies and feeding concerns.
      </footer>
    </div>
  );
}
