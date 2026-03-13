import type { ReactNode } from "react";

import "./app.css";

type AppPageProps = {
  children: ReactNode;
};

export const AppPage = ({ children }: AppPageProps) => (
  <div className="app-page">{children}</div>
);
