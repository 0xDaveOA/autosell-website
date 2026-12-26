"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { PhotoUpdatingFallback } from "@/components/PhotoUpdatingFallback";

/**
 * Homepage hero photo. Shows the clean full photo as before; only if it fails
 * to load (temporary photo server upgrade) is it swapped for the neutral
 * "Photo updating" placeholder, which fills the same frame.
 */
export function HeroListingPhoto({
  src,
  alt,
  unoptimized,
}: {
  src: string;
  alt: string;
  unoptimized: boolean;
}) {
  const [errored, setErrored] = useState(false);
  const ref = useRef<HTMLImageElement | null>(null);

  // The photo may already have failed before hydration attached onError.
  useEffect(() => {
    const el = ref.current;
    if (el && el.complete && el.naturalWidth === 0) setErrored(true);
  }, [src]);

  if (errored) return <PhotoUpdatingFallback />;

  return (
    <Image
      ref={ref}
      src={src}
      alt={alt}
      fill
      priority
      unoptimized={unoptimized}
      sizes="(max-width:1024px) 100vw, 600px"
      className="object-cover object-center transition-transform duration-700 group-hover:scale-[1.02]"
      onError={() => setErrored(true)}
    />
  );
}
