"use client";

import Image from "next/image";
import { useState } from "react";

type Props = {
  src: string;
  alt: string;
  eager: boolean;
};

export default function Lab7Image({ src, alt, eager }: Props) {
  const [failedSource, setFailedSource] = useState<string | null>(null);

  return (
    <div className="aspect-video w-full overflow-hidden bg-slate-200">
      {failedSource === src ? (
        <div role="img" aria-label={`Image unavailable. ${alt}`}
          className="flex h-full items-center justify-center px-5 text-center font-semibold text-slate-800">
          <span aria-hidden="true">Image unavailable</span>
        </div>
      ) : (
        <Image
          src={src}
          alt={alt}
          width={1280}
          height={720}
          sizes="(min-width: 1024px) 480px, (min-width: 768px) 45vw, calc(100vw - 2.5rem)"
          loading={eager ? "eager" : "lazy"}
          className="h-full w-full object-cover"
          onError={() => setFailedSource(src)}
        />
      )}
    </div>
  );
}
