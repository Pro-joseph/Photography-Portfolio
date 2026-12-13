"use client";

import Image from "next/image";
import { useState } from "react";

export function JournalImage({
  src,
  sizes,
  aspectRatio,
  fit = "contain",
}: {
  src: string;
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
        alt=""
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
