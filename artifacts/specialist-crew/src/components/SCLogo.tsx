type Props = {
  size?: "sm" | "md" | "lg";
  variant?: "dark" | "light" | "mark-only" | "horizontal";
  className?: string;
  style?: React.CSSProperties;
};

const HEIGHTS = { sm: 28, md: 40, lg: 56 };

export default function SCLogo({ size = "md", variant = "horizontal", className = "", style }: Props) {
  const h = HEIGHTS[size];

  if (variant === "mark-only") {
    return (
      <img
        src="/brand/mark.png"
        alt="Specialist Crew mark"
        height={h}
        style={{ height: h, width: "auto", display: "block", ...style }}
        className={className}
      />
    );
  }

  if (variant === "dark") {
    return (
      <img
        src="/brand/logo-horizontal-alt.png"
        alt="Specialist Crew"
        height={h}
        style={{ height: h, width: "auto", display: "block", ...style }}
        className={className}
      />
    );
  }

  return (
    <img
      src="/brand/logo-horizontal.png"
      alt="Specialist Crew"
      height={h}
      style={{ height: h, width: "auto", display: "block", ...style }}
      className={className}
    />
  );
}
