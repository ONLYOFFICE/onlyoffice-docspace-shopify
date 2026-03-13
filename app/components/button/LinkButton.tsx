import type { ReactNode } from "react";

import "./button.css";

type LinkButtonVariant = "primary" | "outline" | "white";

type LinkButtonProps = {
  variant?: LinkButtonVariant;
  href: string;
  children: ReactNode;
};

export const LinkButton = ({ variant = "primary", href, children }: LinkButtonProps) => (
  <button
    className={`btn btn--${variant}`}
    onClick={() => window.open(href, "_blank", "noopener,noreferrer")}
  >
    {children}
  </button>
);
