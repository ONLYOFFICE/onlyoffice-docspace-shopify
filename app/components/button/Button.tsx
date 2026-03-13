import type { ButtonHTMLAttributes, ReactNode } from "react";

import "./button.css";

type ButtonVariant = "primary" | "outline" | "white" | "secondary" | "danger" | "danger-confirm";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  children: ReactNode;
  loading?: boolean;
  loadingText?: string;
};

export const Button = ({ variant = "primary", children, loading, loadingText, className, disabled, ...props }: ButtonProps) => (
  <button
    className={`btn btn--${variant}${className ? ` ${className}` : ""}`}
    disabled={disabled || loading}
    {...props}
  >
    {loading && <span className="spinner" />}
    {loading && loadingText ? loadingText : children}
  </button>
);
