import type { ReactNode } from "react";
import "./demo-theme.css";

export default function DemoLayout({ children }: { children: ReactNode }) {
  return <div>{children}</div>;
}
