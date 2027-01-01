import { Moon, Sun } from "lucide-react";
import type { PageId } from "./Sidebar";
import type { Theme } from "../hooks/useTheme";

const pageHeadings: Record<
  Exclude<PageId, "dashboard">,
  { title: string; eyebrow: string }
> = {
  simulator: { title: "Simulation studio", eyebrow: "BUILD A SCHEDULING SCENARIO" },
  comparison: { title: "Algorithm comparison", eyebrow: "FIND THE RIGHT STRATEGY" },
  learning: { title: "Learning center", eyebrow: "THE BUILDING BLOCKS" },
};

interface TopbarProps {
  page: PageId;
  theme: Theme;
  onToggleTheme: () => void;
}

export function Topbar({ page, theme, onToggleTheme }: TopbarProps) {
  const now = new Date();
  const hour = now.getHours();
  const heading =
    page === "dashboard"
      ? {
          title:
            hour < 12
              ? "Good morning"
              : hour < 18
                ? "Good afternoon"
                : "Good evening",
          eyebrow: new Intl.DateTimeFormat("en", {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
          })
            .format(now)
            .toUpperCase(),
        }
      : pageHeadings[page];
  return (
    <header className="topbar">
      <div>
        <div className="eyebrow">{heading.eyebrow}</div>
        <h1>{heading.title}</h1>
      </div>
      <div className="topbar-actions">
        <button
          className="theme-toggle"
          type="button"
          aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
          onClick={onToggleTheme}
        >
          {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
          <span>{theme === "light" ? "Dark mode" : "Light mode"}</span>
        </button>
      </div>
    </header>
  );
}
