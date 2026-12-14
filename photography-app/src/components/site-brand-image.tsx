import Image from "next/image";

export function SiteBrandImage({
  src,
  className,
}: {
  src: string;
  className: string;
}) {
  return (
    <Image
      alt=""
      className={className}
      height={96}
      src={src}
      unoptimized
      width={320}
    />
  );
}
