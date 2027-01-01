import {
  BookOpen,
  Command,
  GitCompareArrows,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  SlidersHorizontal,
} from "lucide-react";

export type PageId = "dashboard" | "simulator" | "comparison" | "learning";

const links: { id: PageId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Overview", icon: LayoutDashboard },
  { id: "simulator", label: "Simulator", icon: SlidersHorizontal },
  { id: "comparison", label: "Compare algorithms", icon: GitCompareArrows },
  { id: "learning", label: "Learning center", icon: BookOpen },
];

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  collapsed: boolean;
  onToggle: () => void;
}

export function Sidebar({
  activePage,
  onNavigate,
  collapsed,
  onToggle,
}: SidebarProps) {
  return (
    <aside className={`sidebar ${collapsed ? "sidebar-collapsed" : ""}`}>
      <div className="brand-row">
        <div className="brand-mark"><Command size={19} strokeWidth={2.4} /></div>
        {!collapsed && (
          <span className="brand-name">schedulr<span>.</span></span>
        )}
        <button
          className="icon-button sidebar-toggle"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
        </button>
      </div>
      <div className="workspace-switch">
        <div className="workspace-avatar">CS</div>
        {!collapsed && (
          <div className="workspace-copy">
            <strong>CPU Studio</strong>
            <span>Personal workspace</span>
          </div>
        )}
      </div>
      <div className="nav-label">{!collapsed && "WORKSPACE"}</div>
      <nav className="primary-nav" aria-label="Main navigation">
        {links.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`nav-link ${activePage === id ? "nav-link-active" : ""}`}
            onClick={() => onNavigate(id)}
            aria-current={activePage === id ? "page" : undefined}
            aria-label={label}
            title={collapsed ? label : undefined}
          >
            <Icon size={18} strokeWidth={1.8} />
            {!collapsed && <span>{label}</span>}
            {!collapsed && id === "simulator" && <span className="nav-live-dot" />}
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-tip">
          <div className="tip-orbit">✳</div>
          {!collapsed && (
            <>
              <strong>Curious minds, welcome.</strong>
              <span>Explore how CPU decisions shape performance.</span>
              <button type="button" onClick={() => onNavigate("learning")}>
                Start learning ↗
              </button>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
