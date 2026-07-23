type Props = {
  size?: "sm" | "md" | "lg";
  variant?: "dark" | "light" | "mark-only";
  className?: string;
};

export default function SCLogo({ size = "md", variant = "dark", className = "" }: Props) {
  const scales = { sm: 0.6, md: 1, lg: 1.4 };
  const s = scales[size];
  const w = Math.round(200 * s);
  const h = Math.round(48 * s);
  const textColor = variant === "light" ? "#ffffff" : "#0d0d0d";

  return (
    <svg
      width={w}
      height={h}
      viewBox="0 0 200 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Specialist Crew"
    >
      {/* Mark: pentagon badge with cut top-right corner */}
      <path d="M0 0 L34 0 L48 14 L48 48 L0 48 Z" fill="#f84125" />
      {/* SC initials inside badge */}
      <text
        x="24"
        y="31"
        textAnchor="middle"
        fill="#ffffff"
        fontSize="17"
        fontWeight="800"
        fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
        letterSpacing="-0.5"
      >
        SC
      </text>
      {/* SPECIALIST — light weight, tracked out */}
      <text
        x="60"
        y="20"
        fill={textColor}
        fontSize="10"
        fontWeight="300"
        fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
        letterSpacing="2.2"
        opacity="0.7"
      >
        SPECIALIST
      </text>
      {/* CREW — heavy weight */}
      <text
        x="58"
        y="43"
        fill={textColor}
        fontSize="22"
        fontWeight="800"
        fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
        letterSpacing="-0.8"
      >
        CREW
      </text>
    </svg>
  );
}
