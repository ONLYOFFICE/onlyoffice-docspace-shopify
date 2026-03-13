import type { ReactNode } from "react";

import "./hero.css";

type HeroProps = {
  label: string;
  title: ReactNode;
  description: string;
  children?: ReactNode;
};

export const Hero = ({ label, title, description, children }: HeroProps) => (
  <div className="hero">
    <p className="hero__label">{label}</p>
    <h1 className="hero__title">{title}</h1>
    <p className="hero__description">{description}</p>
    {children && <div className="hero__actions">{children}</div>}
  </div>
);
