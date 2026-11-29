/* eslint-disable @next/next/no-img-element -- tiny static webp assets; next/image adds no value at 24-96px and costs a request rewrite */
import { FOOD_IMAGE, foodImageSrc } from "./food-images";

/**
 * FoodArt: the illustration for a food id, a Microsoft Fluent Emoji 3D
 * image (MIT) served from /public/food. See docs/product/11-food-imagery.md.
 * Unknown ids fall back to a generic bowl so nothing renders empty.
 * Plain <img> with intrinsic size, lazy loading and async decoding: no
 * per-image JS, and the same URL is cached across every screen.
 */

/** True when `id` has a mapped illustration (the generic fallback is not counted). */
export function hasFoodArt(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(FOOD_IMAGE, id);
}

export interface FoodArtProps {
  id: string;
  size?: number;
  className?: string;
  /** Accessible name; omit for decorative use. */
  title?: string;
  /** Eager-load above-the-fold art (default lazy). */
  priority?: boolean;
}

export function FoodArt({ id, size = 48, className = "", title, priority = false }: FoodArtProps) {
  return (
    <img
      src={foodImageSrc(id)}
      width={size}
      height={size}
      alt={title ?? ""}
      aria-hidden={title ? undefined : true}
      title={title}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      className={"inline-block shrink-0 select-none object-contain " + className}
      style={{ width: size, height: size }}
    />
  );
}
