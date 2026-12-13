import { Link, useNavigate, useLocation } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import {
  LayoutDashboard, KeyRound, Wand2, ShieldCheck, History, User, Settings, Lock, LogOut, Menu, Sun, Moon, Loader2, Shield, Link2,
} from "lucide-react";
import { useVault } from "@/lib/vault";
import { Button } from "@/components/ui/button";
import { getTheme, setTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/vault", label: "Vault", icon: KeyRound },
  { to: "/generator", label: "Generator", icon: Wand2 },
  { to: "/security", label: "Security", icon: ShieldCheck },
  { to: "/activity", label: "Activity", icon: History },
  { to: "/blockchain", label: "Blockchain", icon: Link2 },
  { to: "/profile", label: "Profile", icon: User },
  { to: "/settings/security", label: "Settings", icon: Settings },
] as const;

export function FullScreenLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Loading" />
    </div>
  );
}

export function Logo() {
  return (
    <div className="flex items-center gap-2 font-semibold tracking-tight">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground shadow-glow">
        <Shield className="h-4 w-4" />
      </span>
      SecureVault
    </div>
  );
}

/** Guards: signed out → /login; locked → /unlock. */
export function AppShell({ title, actions, children }: { title?: string; actions?: ReactNode; children: ReactNode }) {
  const { ready, session, unlocked, hasVault, lock, signOut } = useVault();
  const navigate = useNavigate();
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(true);

  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  useEffect(() => {
    if (!ready) return;
    if (!session) navigate({ to: "/login" });
    else if (hasVault !== null && !unlocked) navigate({ to: "/unlock" });
  }, [ready, session, unlocked, hasVault, navigate]);

  if (!ready || !session || !unlocked) return <FullScreenLoader />;

  const toggleTheme = () => {
    const next = getTheme() === "light" ? "dark" : "light";
    setTheme(next);
    setDark(next === "dark");
  };

  return (
    <div className="flex min-h-screen bg-background">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-64 border-r border-sidebar-border bg-sidebar p-4 transition-transform md:static md:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="mb-8 px-2 pt-1 text-sidebar-foreground"><Logo /></div>
        <nav className="space-y-1" aria-label="Main">
          {NAV.map(({ to, label, icon: Icon }) => {
            const active = to === "/" ? loc.pathname === "/" : loc.pathname.startsWith(to);
            return (
              <Link
                key={to}
                to={to}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  active && "bg-sidebar-accent text-sidebar-accent-foreground",
                )}
              >
                <Icon className="h-4 w-4" /> {label}
              </Link>
            );
          })}
        </nav>
        <div className="absolute inset-x-4 bottom-4 rounded-lg border border-sidebar-border p-3 font-mono text-[11px] leading-relaxed text-muted-foreground">
          AES-256-GCM · PBKDF2<br />Encrypted in your browser
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-background/70 md:hidden" onClick={() => setOpen(false)} />}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur md:px-8">
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </Button>
          <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
          <div className="ml-auto flex items-center gap-1">
            {actions}
            <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button variant="outline" size="sm" onClick={() => lock("manual")}>
              <Lock className="h-4 w-4" /> <span className="hidden sm:inline">Lock</span>
            </Button>
            <Button variant="ghost" size="icon" onClick={() => signOut()} aria-label="Sign out">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>
        <main className="flex-1 bg-grid p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
