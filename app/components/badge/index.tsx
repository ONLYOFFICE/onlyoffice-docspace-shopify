import type { ReactNode } from "react";

import "./badge.css";

type BadgeVariant = "connected" | "success" | "warning" | "error" | "info";

type BadgeProps = {
  variant?: BadgeVariant;
  dot?: boolean;
  exiting?: boolean;
  children: ReactNode;
};

export const Badge = ({ variant = "connected", dot, exiting, children }: BadgeProps) => (
  <span className={`badge badge--${variant}${exiting ? " badge--exiting" : ""}`}>
    {dot && <span className="badge__dot" />}
    {children}
  </span>
);
