import type { MoodLevelValue } from "@/lib/my-days/validation";

export function MoodFaceIcon({ mood }: { mood: MoodLevelValue }) {
  switch (mood) {
    case "GREAT":
      return (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <circle cx="8.5" cy="9.5" r="1.35" fill="#3C342E" />
          <circle cx="15.5" cy="9.5" r="1.35" fill="#3C342E" />
          <path
            d="M7.5 13.5 C8.5 17.5, 15.5 17.5, 16.5 13.5"
            fill="none"
            stroke="#3C342E"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
    case "HAPPY":
      return (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <circle cx="8.5" cy="9.5" r="1.35" fill="#3C342E" />
          <circle cx="15.5" cy="9.5" r="1.35" fill="#3C342E" />
          <path
            d="M8.5 14 C10 16.4, 14 16.4, 15.5 14"
            fill="none"
            stroke="#3C342E"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );
    case "OKAY":
      return (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <circle cx="8.5" cy="9.5" r="1.35" fill="#3C342E" />
          <circle cx="15.5" cy="9.5" r="1.35" fill="#3C342E" />
          <path
            d="M8.5 15 L15.5 15"
            fill="none"
            stroke="#3C342E"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );
    case "SAD":
      return (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <circle cx="8.5" cy="9.5" r="1.35" fill="#3C342E" />
          <circle cx="15.5" cy="9.5" r="1.35" fill="#3C342E" />
          <path
            d="M8.5 16.2 C10 13.8, 14 13.8, 15.5 16.2"
            fill="none"
            stroke="#3C342E"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

export function HeadingRaysDoodle({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 42 40"
      width="38"
      height="36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M32 6 L36 16"
        stroke="#4A3E35"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M14 14 L25 22"
        stroke="#4A3E35"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M6 29 L19 30"
        stroke="#4A3E35"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CameraDoodle({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 116 84"
      width="98"
      height="72"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Sparkle rays above camera */}
      <path
        d="M14 25 L6 23 M21 15 L15 9 M31 11 L29 4 M42 12 L43 5"
        stroke="#4A3E35"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      {/* Camera body (tilted slightly like hand-drawn sketch) */}
      <g transform="rotate(11 56 46)">
        <rect
          x="22"
          y="22"
          width="64"
          height="46"
          rx="11"
          fill="#FFFCF8"
          stroke="#4A3E35"
          strokeWidth="2.1"
        />
        {/* Inner camera outline */}
        <rect
          x="27"
          y="27"
          width="54"
          height="36"
          rx="7"
          fill="none"
          stroke="#4A3E35"
          strokeWidth="1.3"
          opacity="0.72"
        />
        {/* Shutter button */}
        <path
          d="M32 22 L32 18.5 C32 17.4 33 16.8 34.5 16.8 L43 16.8 C44.5 16.8 45.5 17.4 45.5 18.5 L45.5 22"
          fill="#FFFCF8"
          stroke="#4A3E35"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Top viewfinder bump */}
        <path
          d="M54 22 L56 17.5 L72 17.5 L74 22"
          fill="#FFFCF8"
          stroke="#4A3E35"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Flash window */}
        <rect
          x="65"
          y="31"
          width="10"
          height="6"
          rx="2"
          fill="#FAD9C5"
          stroke="#4A3E35"
          strokeWidth="1.4"
        />
        {/* Lens */}
        <circle
          cx="54"
          cy="46"
          r="12.5"
          fill="#FFFDF9"
          stroke="#4A3E35"
          strokeWidth="2"
        />
        <circle
          cx="54"
          cy="46"
          r="8.2"
          fill="#F5EFE6"
          stroke="#4A3E35"
          strokeWidth="1.5"
        />
        <circle cx="54" cy="46" r="4.2" fill="#4A3E35" />
        <circle cx="51.8" cy="43.8" r="1.4" fill="#FFFCF8" />
      </g>
      {/* Two tiny hand-drawn hearts */}
      <path
        d="M95 45 C95 42.5, 98.5 42, 99.5 44.3 C100.5 42, 104 42.5, 104 45 C104 48, 99.5 51, 99.5 51 C99.5 51, 95 48, 95 45 Z"
        fill="#FAD9C5"
        stroke="#4A3E35"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M104 34 C104 32.3, 106.5 32, 107.2 33.6 C107.9 32, 110.4 32.3, 110.4 34 C110.4 36.1, 107.2 38.2, 107.2 38.2 C107.2 38.2, 104 36.1, 104 34 Z"
        fill="#FAD9C5"
        stroke="#4A3E35"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ClothespinSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 22 44"
      width="17"
      height="34"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Wooden body */}
      <path
        d="M6.5 3.5 C6.5 2.4 7.4 1.5 8.5 1.5 L13.5 1.5 C14.6 1.5 15.5 2.4 15.5 3.5 L16.2 40.2 C16.2 41.3 15.3 42.2 14.2 42.2 L7.8 42.2 C6.7 42.2 5.8 41.3 5.8 40.2 Z"
        fill="#C99B6E"
        stroke="#4A3E35"
        strokeWidth="1.55"
        strokeLinejoin="round"
      />
      {/* Subtle wood grain shading on right half */}
      <path
        d="M11.2 2.2 L11.4 41.5"
        stroke="#8C623E"
        strokeWidth="1"
        opacity="0.55"
      />
      {/* Spring clasp line */}
      <path
        d="M5.5 21.5 L16.5 21.5"
        stroke="#4A3E35"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M6.3 25 L15.7 25"
        stroke="#6B5442"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function HangingStringSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1000 66"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={className}
    >
      {/* Main gently sagging twine */}
      <path
        d="M 32 16 Q 500 58 968 16"
        fill="none"
        stroke="#5C493C"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      {/* Left tied ribbon bow */}
      <g stroke="#5C493C" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M 32 16 C 18 5, 6 12, 16 19 C 22 23, 29 19, 32 16 Z" />
        <path d="M 32 16 C 35 4, 48 6, 43 16 C 40 21, 35 19, 32 16 Z" />
        <path d="M 32 16 C 27 25, 22 33, 17 37" />
        <path d="M 32 16 C 32 26, 34 34, 38 38" />
      </g>
      {/* Right tied ribbon bow */}
      <g stroke="#5C493C" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M 968 16 C 982 5, 994 12, 984 19 C 978 23, 971 19, 968 16 Z" />
        <path d="M 968 16 C 965 4, 952 6, 957 16 C 960 21, 965 19, 968 16 Z" />
        <path d="M 968 16 C 973 25, 978 33, 983 37" />
        <path d="M 968 16 C 968 26, 966 34, 962 38" />
      </g>
    </svg>
  );
}

export function HeartDoodle({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 56 56"
      width="44"
      height="44"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Tiny sparkle rays */}
      <path
        d="M21 12 L18 6 M31 11 L32 4 M41 16 L47 12"
        stroke="#4A3E35"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Hand-drawn pastel heart */}
      <path
        d="M28 47 C28 47, 13 37.5, 13 26.8 C13 21.5, 17.2 18.2, 21.8 19.2 C24.6 19.8, 26.8 21.8, 28 24.4 C29.2 21.8, 31.4 19.8, 34.2 19.2 C38.8 18.2, 43 21.5, 43 26.8 C43 37.5, 28 47, 28 47 Z"
        fill="#F4D7D3"
        stroke="#4A3E35"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
