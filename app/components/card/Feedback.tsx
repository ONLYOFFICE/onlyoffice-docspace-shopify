import type { ComponentType, ReactNode } from "react";

import "./card.css";

type FeedbackCardProps = {
  icon: ComponentType;
  iconBg: string;
  iconColor: string;
  title: string;
  description: string;
  children?: ReactNode;
};

export const FeedbackCard = ({ icon: Icon, iconBg, iconColor, title, description, children }: FeedbackCardProps) => (
  <div className="card">
    <div className="card__row">
      <div className="card__icon" style={{ background: iconBg, color: iconColor }}>
        <Icon />
      </div>
      <div className="card__content">
        <h3 className="card__title">{title}</h3>
        <p className="card__text">{description}</p>
        {children && <div className="card__actions">{children}</div>}
      </div>
    </div>
  </div>
);
