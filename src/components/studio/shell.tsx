import { useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Inbox,
  FolderKanban,
  Compass,
  FlaskConical,
  Server,
  BadgeCheck,
  GraduationCap,
  Archive,
  Settings2,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Bell,
  ChevronDown,
  ChevronRight,
  ShieldCheck,
  CircleHelp,
  Layers3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStudio } from "@/lib/studio/store";
import { Badge, Footer, Modal } from "./shared";
const nav = [
  { name: "Overview", path: "/", icon: LayoutDashboard, phase: "" },
  { name: "Demand Inbox", path: "/inbox", icon: Inbox, phase: "" },
  { name: "Programs", path: "/programs", icon: FolderKanban, phase: "" },
  { name: "Discovery", path: "/discovery", icon: Compass, phase: "" },
  { name: "Experimentation", path: "/experimentation", icon: FlaskConical, phase: "P2" },
  { name: "Test Environments", path: "/test-environments", icon: Server, phase: "P2" },
  { name: "Validations", path: "/validations", icon: BadgeCheck, phase: "P3" },
  { name: "Graduation", path: "/graduation", icon: GraduationCap, phase: "P4" },
  { name: "Archive", path: "/archive", icon: Archive, phase: "" },
] as const;
export function StudioShell({ children }: { children: ReactNode }) {
  const { domain, storageError } = useStudio();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [help, setHelp] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const count = domain.submissions.filter((s) => s.status === "New").length;
  const title = nav.find((n) => n.path === path)?.name ?? "Administration";
  const toggle = () => {
    if (window.innerWidth <= 800) setMobileOpen((v) => !v);
    else setCollapsed((v) => !v);
  };
  return (
    <div className="studio-shell">
      <aside
        className={`studio-sidebar ${collapsed ? "is-collapsed" : ""} ${mobileOpen ? "mobile-open" : ""}`}
      >
        <Link to="/" className="brand" aria-label="Aurumi Demand Studio">
          <div className="brand-mark">
            <svg viewBox="0 0 32 34" width="31" height="33" aria-hidden="true">
              <path d="M15.8 2 1 31h8l7-15 7 15h8L16.2 2Z" fill="currentColor" />
              <path d="m11 27 5-10 5 10Z" fill="var(--sidebar)" />
            </svg>
          </div>
          {!collapsed && (
            <div className="hide-mini">
              <div className="brand-name text-foreground">aurumi</div>
              <div className="brand-sub">DEMAND STUDIO</div>
            </div>
          )}
        </Link>
        <div className="workspace-choice">
          <div className="workspace-icon">
            <Layers3 size={16} />
          </div>
          {!collapsed && (
            <>
              <div className="hide-mini flex-1">
                <div className="text-xs font-semibold">Aurumi Workspace</div>
                <div className="mt-1 text-[10px] text-muted-foreground">Internal workspace</div>
              </div>
              <ChevronDown size={13} className="hide-mini text-muted-foreground" />
            </>
          )}
        </div>
        <div className="nav-caption hide-mini">WORKSPACE</div>
        <nav className="nav-items">
          {nav.map((n) => (
            <Link
              key={n.path}
              to={n.path}
              onClick={() => setMobileOpen(false)}
              title={n.name}
              className={`nav-link ${path === n.path ? "active" : ""}`}
            >
              <n.icon size={17} strokeWidth={1.7} />
              {!collapsed && (
                <>
                  <span className="hide-mini">{n.name}</span>
                  {n.name === "Demand Inbox" && (
                    <span className="nav-count hide-mini">{count}</span>
                  )}
                  {n.phase && <span className="phase-tag hide-mini">{n.phase}</span>}
                </>
              )}
            </Link>
          ))}
        </nav>
        <div className="nav-caption hide-mini mt-7">MANAGEMENT</div>
        <nav className="nav-items">
          <Link
            to="/administration"
            title="Administration"
            className={`nav-link ${path === "/administration" ? "active" : ""}`}
          >
            <Settings2 size={17} strokeWidth={1.7} />
            {!collapsed && <span className="hide-mini">Administration</span>}
          </Link>
        </nav>
        <div className="sidebar-bottom">
          {!collapsed && (
            <div className="reference-label hide-mini">
              <div className="flex items-center gap-2 text-[11px] font-semibold">
                <ShieldCheck size={14} className="text-primary" />
                Reference environment
              </div>
              <p>
                Synthetic data. Mock integrations.
                <br />
                Not for live customer information.
              </p>
            </div>
          )}
          <div className="profile">
            <div className="avatar">AR</div>
            {!collapsed && (
              <>
                <div className="hide-mini flex-1">
                  <div className="text-xs font-semibold">Ananya Rao</div>
                  <div className="mt-1 text-[10px] text-muted-foreground">
                    Synthetic internal user
                  </div>
                </div>
                <ChevronDown size={13} className="hide-mini text-muted-foreground" />
              </>
            )}
          </div>
        </div>
      </aside>
      <div className={`studio-main ${collapsed ? "collapsed" : ""}`}>
        <header className="topbar">
          <div className="topbar-left">
            <Button
              variant="ghost"
              size="icon"
              title="Toggle navigation"
              aria-label="Toggle navigation"
              onClick={toggle}
            >
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </Button>
            <span className="hidden text-xs font-medium lg:block">{title}</span>
            <span className="hidden h-4 border-l lg:block" />
            <form
              className="top-search"
              onSubmit={(e) => {
                e.preventDefault();
                void navigate({ to: "/inbox", search: { q: search } });
              }}
            >
              <Search size={15} />
              <input
                aria-label="Search workspace"
                placeholder="Search workspace…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <span className="kbd">↵</span>
            </form>
          </div>
          <div className="topbar-right">
            <span className="reference-top">
              <Badge tone="green">
                <span className="dot bg-success" />
                Internal workspace
              </Badge>
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Reference information"
              title="Reference information"
              onClick={() => setHelp(true)}
            >
              <CircleHelp />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Notifications"
              title="Notifications"
              onClick={() => setNotifications(true)}
            >
              <Bell />
            </Button>
          </div>
        </header>
        <main className="page-content">
          {storageError && <div className="inline-error mb-4">{storageError}</div>}
          {children}
          <Footer />
        </main>
      </div>
      <Modal title="Reference environment" open={help} onClose={() => setHelp(false)}>
        <p className="text-sm leading-7 text-muted-foreground">
          Aurumi Demand Studio is a Phase 1 functional engineering reference. All identities and
          business data are synthetic. AI Studio, DevHarmony and Aura are mock services, not
          connected external systems. Changes are saved in this browser only. Production
          authentication and partner isolation are not implemented.
        </p>
      </Modal>
      <Modal
        title="Priority notifications"
        open={notifications}
        onClose={() => setNotifications(false)}
      >
        <p className="text-sm text-muted-foreground">{count} new submissions await review.</p>
        <Button asChild>
          <Link to="/inbox" search={{ status: "New" }} onClick={() => setNotifications(false)}>
            Open new submissions
            <ChevronRight />
          </Link>
        </Button>
      </Modal>
    </div>
  );
}
