import { redirect } from "next/navigation";

/** The pantry now lives inside Foods ("Cook from what you have"). */
export default function PantryPage() {
  redirect("/explore#pantry");
}
