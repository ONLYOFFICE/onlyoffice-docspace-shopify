import "./banner.css";

type BannerProps = {
  type: "success" | "error";
  message: string;
  fading?: boolean;
  onDismiss?: () => void;
};

export const Banner = ({ type, message, fading, onDismiss }: BannerProps) => (
  <div className={`banner banner--${type}${fading ? " banner--fade-out" : ""}`}>
    <span>{type === "success" ? "✓" : "✕"}</span>
    <span>{message}</span>
    {onDismiss && (
      <button className="banner__dismiss" onClick={onDismiss} aria-label="Dismiss">
        ×
      </button>
    )}
  </div>
);
