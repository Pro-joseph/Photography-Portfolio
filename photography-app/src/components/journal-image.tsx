"use client";

import Image from "next/image";
import { useState } from "react";

export function JournalImage({
  src,
  alt = "",
  sizes,
  aspectRatio,
  fit = "contain",
}: {
  src: string;
  alt?: string;
  sizes: string;
  aspectRatio?: number;
  fit?: "contain" | "cover";
}) {
  const [naturalAspectRatio, setNaturalAspectRatio] = useState<number | null>(null);

  return (
    <div
      className="journal-image"
      style={aspectRatio ? { aspectRatio } : naturalAspectRatio ? { aspectRatio: naturalAspectRatio } : undefined}
    >
      <Image
        alt={alt}
        fill
        onLoad={(event) => {
          const { naturalWidth, naturalHeight } = event.currentTarget;
          if (!aspectRatio && naturalHeight > 0) setNaturalAspectRatio(naturalWidth / naturalHeight);
        }}
        sizes={sizes}
        src={src}
        style={{ objectFit: fit }}
      />
    </div>
  );
}
