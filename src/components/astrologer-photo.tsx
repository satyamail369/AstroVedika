"use client";

import Image from "next/image";
import { useState } from "react";

type Props = {
  src?: string;
  alt: string;
  initials: string;
  className: string;
  sizes: string;
};

export function AstrologerPhoto({ src, alt, initials, className, sizes }: Props) {
  const [unavailable, setUnavailable] = useState(false);

  return (
    <span className={`astrologer-photo-frame ${className}`} aria-label={alt} role="img">
      <span className="astrologer-photo-fallback" aria-hidden="true">{initials}</span>
      {src && !unavailable && (
        <Image
          alt=""
          className="astrologer-photo-image"
          fill
          onError={() => setUnavailable(true)}
          sizes={sizes}
          src={src}
          unoptimized
        />
      )}
    </span>
  );
}
