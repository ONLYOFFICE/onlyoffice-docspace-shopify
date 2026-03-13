import type { ReactNode } from "react";

import "./section.css";

type SectionProps = {
  heading: string;
  children: ReactNode;
};

export const Section = ({ heading, children }: SectionProps) => (
  <div className="section">
    <h2 className="section__heading">{heading}</h2>
    {children}
  </div>
);