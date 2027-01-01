import { Menu, Moon, Sun, X } from "lucide-react";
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
  collapsed: boolean;
  isMobileViewport: boolean;
  mobileNavigationOpen: boolean;
  onToggleNavigation: () => void;
  onToggleTheme: () => void;
}

export function Topbar({
  page,
  theme,
  collapsed,
  isMobileViewport,
  mobileNavigationOpen,
  onToggleNavigation,
  onToggleTheme,
}: TopbarProps) {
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
      <div className="topbar-heading">
        <button
          className="icon-button navigation-toggle"
          type="button"
          aria-label={
            isMobileViewport
              ? mobileNavigationOpen
                ? "Close navigation"
                : "Open navigation"
              : collapsed
                ? "Expand navigation"
                : "Collapse navigation"
          }
          aria-expanded={
            isMobileViewport ? mobileNavigationOpen : !collapsed
          }
          aria-controls="app-sidebar"
          onClick={onToggleNavigation}
        >
          {isMobileViewport && mobileNavigationOpen ? (
            <X size={19} />
          ) : (
            <Menu size={19} />
          )}
        </button>
        <div>
          <div className="eyebrow">{heading.eyebrow}</div>
          <h1>{heading.title}</h1>
        </div>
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
