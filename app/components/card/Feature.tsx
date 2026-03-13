import type { ComponentType } from "react";

import "./card.css";

type FeatureCardProps = {
  icon: ComponentType;
  title: string;
  description: string;
  iconBg: string;
  iconColor: string;
};

export const FeatureCard = ({ icon: Icon, title, description, iconBg, iconColor }: FeatureCardProps) => (
  <div className="feature">
    <div className="feature__icon" style={{ background: iconBg, color: iconColor }}>
      <Icon />
    </div>
    <h3 className="feature__title">{title}</h3>
    <p className="feature__description">{description}</p>
  </div>
);
