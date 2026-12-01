import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode } from "react";
import {
  Bell,
  Settings,
  LogOut,
  Sprout,
  LayoutGrid,
  Leaf,
  ScanLine,
  BookOpen,
  CalendarCheck,
  HeartPulse,
  Camera,
  BarChart3,
  User,
  SlidersHorizontal,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { collectionQuery, today } from "@/lib/plant-data";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

const NAV = [
  ["/dashboard", "Dashboard", LayoutGrid],
  ["/plants", "My Plants", Leaf],
  ["/scanner", "Scanner", ScanLine],
  ["/encyclopedia", "Encyclopedia", BookOpen],
  ["/tasks", "Care Tasks", CalendarCheck],
  ["/health", "Health", HeartPulse],
  ["/journal", "Journal", Camera],
  ["/analytics", "Analytics", BarChart3],
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const nav = useNavigate();
  const qc = useQueryClient();
  const { data } = useQuery(collectionQuery);

  const preferences = data?.profile?.preferences as
    { notifyTasks?: boolean; notifyWeather?: boolean } | undefined;
  const due =
    preferences?.notifyTasks === false
      ? []
      : (data?.tasks ?? []).filter((t) => !t.completed_at && t.due_date <= today());
  const displayName = data?.profile?.display_name ?? "Plant Parent";
  const initials = displayName.trim().slice(0, 1).toUpperCase() || "P";

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    nav({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen pb-24 lg:pb-6">
      <header className="fixed inset-x-0 top-0 z-40 px-3 pt-3 md:px-6">
        <div className="glass-elevated mx-auto flex max-w-[1460px] items-center justify-between gap-2 rounded-full px-3.5 py-1.5">
          {/* Left: Brand Logo & Name */}
          <Link
            to="/dashboard"
            className="flex shrink-0 items-center gap-2.5 pr-2 font-display text-sm font-semibold tracking-tight text-foreground"
          >
            <span className="flex size-7 items-center justify-center rounded-full bg-lime text-lime-foreground shadow-sm">
              <Sprout className="size-4" />
            </span>
            <span className="whitespace-nowrap">Plant Parent</span>
          </Link>

          {/* Center: 8 Main Navigation Items */}
          <nav
            aria-label="Primary navigation"
            className="no-scrollbar hidden items-center justify-center gap-0.5 overflow-x-auto lg:flex"
          >
            {NAV.map(([to, label]) => {
              const active = path.startsWith(to);
              return (
                <Link
                  key={to}
                  to={to}
                  className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-150 ${
                    active
                      ? "bg-lime text-lime-foreground shadow-lime"
                      : "text-foreground/80 hover:bg-white/10 hover:text-foreground"
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Notifications, Settings, Profile Dropdown (with Logout inside) */}
          <div className="flex shrink-0 items-center gap-1">
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="relative flex size-8 items-center justify-center rounded-full text-foreground/85 transition-colors hover:bg-white/10 hover:text-foreground"
                  aria-label="Notifications"
                >
                  <Bell className="size-4" />
                  {due.length > 0 && (
                    <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-lime ring-2 ring-ink-2" />
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-semibold">Notifications</p>
                  <Link to="/tasks" className="text-[11px] font-medium text-lime hover:underline">
                    View all
                  </Link>
                </div>
                {due.length === 0 ? (
                  <p className="rounded-2xl bg-white/5 p-3 text-xs text-muted-foreground">
                    You&apos;re all caught up on plant care.
                  </p>
                ) : (
                  <div className="max-h-72 space-y-2 overflow-y-auto">
                    {due.slice(0, 6).map((t) => (
                      <Link
                        key={t.id}
                        to="/tasks"
                        className="block rounded-2xl border border-white/8 bg-white/5 p-3 text-xs transition-colors hover:bg-white/10"
                      >
                        <p className="font-medium text-foreground">{t.title}</p>
                        <p className="mt-1 text-muted-foreground">
                          <span className={t.due_date < today() ? "text-rose" : "text-lime"}>
                            {t.due_date < today() ? "Overdue" : "Due today"}
                          </span>{" "}
                          · {data?.plants.find((p) => p.id === t.plant_id)?.nickname ?? "General"}
                        </p>
                      </Link>
                    ))}
                  </div>
                )}
              </PopoverContent>
            </Popover>

            <Link
              to="/settings"
              className={`flex size-8 items-center justify-center rounded-full transition-colors ${
                path.startsWith("/settings")
                  ? "bg-white/15 text-lime"
                  : "text-foreground/85 hover:bg-white/10 hover:text-foreground"
              }`}
              aria-label="Settings"
            >
              <Settings className="size-4" />
            </Link>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Profile menu"
                  className="ml-0.5 flex size-8 items-center justify-center overflow-hidden rounded-full border border-white/20 bg-botanic text-xs font-semibold text-lime-foreground transition-transform hover:scale-105 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-lime"
                >
                  {data?.profile?.avatar_url ? (
                    <img
                      src={data.profile.avatar_url}
                      alt={displayName}
                      className="size-full object-cover"
                    />
                  ) : (
                    initials
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="flex items-center gap-2.5 py-2">
                  <span className="flex size-7 items-center justify-center overflow-hidden rounded-full bg-botanic text-xs font-semibold text-lime-foreground">
                    {data?.profile?.avatar_url ? (
                      <img
                        src={data.profile.avatar_url}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      initials
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">{displayName}</p>
                    <p className="text-[10px] font-normal text-muted-foreground">
                      Personal sanctuary
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-white/10" />
                <DropdownMenuItem asChild className="cursor-pointer rounded-xl focus:bg-white/10">
                  <Link to="/settings">
                    <User className="size-3.5" />
                    Profile &amp; account
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer rounded-xl focus:bg-white/10">
                  <Link to="/settings">
                    <SlidersHorizontal className="size-3.5" />
                    Preferences
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="bg-white/10" />
                <DropdownMenuItem
                  onClick={signOut}
                  className="cursor-pointer rounded-xl text-rose focus:bg-rose/15 focus:text-rose"
                >
                  <LogOut className="size-3.5" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="pt-16">{children}</main>

      {/* Compact Responsive Mobile / Tablet Bottom Glass Bar */}
      <nav
        aria-label="Mobile navigation"
        className="glass-elevated fixed inset-x-3 bottom-3 z-40 flex items-center justify-around rounded-full p-1.5 lg:hidden"
      >
        {NAV.filter((_, i) => [0, 1, 2, 4, 5].includes(i)).map(([to, label, Icon]) => {
          const active = path.startsWith(to);
          return (
            <Link
              key={to}
              to={to}
              className={`flex flex-col items-center gap-0.5 rounded-full px-3 py-1.5 text-[10px] font-medium transition-colors ${
                active ? "bg-lime text-lime-foreground" : "text-foreground/75 hover:text-foreground"
              }`}
            >
              <Icon className="size-4" />
              {label.split(" ")[0]}
            </Link>
          );
        })}
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-9 rounded-full"
              aria-label="More pages"
            >
              <LayoutGrid className="size-4" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-52 p-2">
            {NAV.filter((_, i) => [3, 6, 7].includes(i)).map(([to, label, Icon]) => (
              <Link
                key={to}
                to={to}
                className={`flex items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-medium transition-colors ${
                  path.startsWith(to) ? "bg-lime text-lime-foreground" : "hover:bg-white/10"
                }`}
              >
                <Icon className="size-4" />
                {label}
              </Link>
            ))}
          </PopoverContent>
        </Popover>
      </nav>
    </div>
  );
}
