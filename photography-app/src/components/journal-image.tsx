"use client";

import Image from "next/image";
import { useState } from "react";

export function JournalImage({
  src,
  sizes,
}: {
  src: string;
  sizes: string;
}) {
  const [aspectRatio, setAspectRatio] = useState<number | null>(null);

  return (
    <div
      className="journal-image"
      style={aspectRatio ? { aspectRatio } : undefined}
    >
      <Image
        alt=""
        fill
        onLoad={(event) => {
          const { naturalWidth, naturalHeight } = event.currentTarget;
          if (naturalHeight > 0) setAspectRatio(naturalWidth / naturalHeight);
        }}
        sizes={sizes}
        src={src}
        style={{ objectFit: "contain" }}
      />
    </div>
  );
}
