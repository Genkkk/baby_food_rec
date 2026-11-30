import { redirect } from "next/navigation";

/** TinyTable is free (docs/product/10-free-rules-only.md): the old /pricing URL goes home. */
export default function PricingPage(): never {
  redirect("/");
}
