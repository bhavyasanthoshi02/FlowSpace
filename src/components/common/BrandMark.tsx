import Image from "next/image";

interface BrandMarkProps {
  size?: number;
}

const LOGO_ASPECT_RATIO = 689 / 478;

export function BrandMark({ size = 34 }: BrandMarkProps) {
  const width = Math.round(size * LOGO_ASPECT_RATIO);

  return (
    <Image
      src="/flowspace-logo.png"
      alt="Flowspace logo"
      width={width}
      height={size}
      priority
      style={{
        width: `${width}px`,
        height: `${size}px`,
        objectFit: "contain",
        flexShrink: 0,
      }}
    />
  );
}
