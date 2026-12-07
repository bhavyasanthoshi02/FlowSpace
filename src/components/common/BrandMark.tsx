interface BrandMarkProps {
  size?: number;
}

export function BrandMark({ size = 32 }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="10" fill="#F6B58F" fillOpacity="0.28" />
      <rect
        x="0.5"
        y="0.5"
        width="35"
        height="35"
        rx="9.5"
        stroke="#F6B58F"
        strokeOpacity="0.6"
      />
      <rect x="8.5" y="9" width="12" height="7" rx="3.5" fill="#F6B58F" />
      <rect x="8.5" y="19" width="19" height="7.5" rx="3.75" fill="#A3B89D" />
      <circle cx="24.5" cy="12.5" r="3" fill="#343A35" />
    </svg>
  );
}
