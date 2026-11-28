"use client";

/**
 * Cook mode route. The room itself lives in ./cook-mode; useSearchParams
 * needs a Suspense boundary while the page prerenders, so the fallback is
 * the empty dark room (no flash of the light canvas).
 */

import { Suspense } from "react";
import { CookMode } from "./cook-mode";

export default function CookPage() {
  return (
    <Suspense fallback={<div className="fixed inset-0 z-50 bg-fg" aria-hidden />}>
      <CookMode />
    </Suspense>
  );
}
