"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  BookOpenCheck,
  CalendarCheck2,
  GraduationCap,
  History,
  LayoutDashboard,
  ShieldCheck,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Profile, UserRole } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/theme-toggle";
import { SignOutButton } from "@/components/sign-out-button";
import { PresentlyLogo } from "@/components/presently-logo";

export interface NavItem {
  label: string;
  href: string;
  icon:
    | "dashboard"
    | "users"
    | "classes"
    | "attendance"
    | "reports"
    | "history";
}

function renderNavIcon(icon: NavItem["icon"], className: string) {
  switch (icon) {
    case "users":
      return <Users className={className} />;
    case "classes":
      return <BookOpen className={className} />;
    case "attendance":
      return <CalendarCheck2 className={className} />;
    case "reports":
      return <BarChart3 className={className} />;
    case "history":
      return <History className={className} />;
    case "dashboard":
    default:
      return <LayoutDashboard className={className} />;
  }
}

function getRoleMeta(role: UserRole) {
  switch (role) {
    case "master_admin":
      return {
        label: "Master Admin",
        badgeVariant: "default" as const,
        Icon: ShieldCheck,
      };
    case "teacher":
      return {
        label: "Teacher",
        badgeVariant: "lime" as const,
        Icon: BookOpenCheck,
      };
    case "student":
      return {
        label: "Student",
        badgeVariant: "secondary" as const,
        Icon: GraduationCap,
      };
  }
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function AppShell({
  profile,
  navItems,
  children,
}: {
  profile: Profile;
  navItems: NavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const roleMeta = getRoleMeta(profile.role);
  const RoleIcon = roleMeta.Icon;

  return (
    <div className="relative min-h-screen bg-background text-foreground flex flex-col md:flex-row">
      {/* Subtle top ambient violet glow in dark mode */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(124,92,255,0.14),transparent)] z-0"
      />

      {/* Desktop Docked Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-border bg-card z-30">
        <div className="flex items-center gap-3 px-5 h-16 border-b border-border">
          <div className="h-9 w-9 rounded-xl bg-primary/15 border border-primary/35 text-primary flex items-center justify-center">
            <PresentlyLogo className="h-5 w-5" />
          </div>
          <div>
            <span className="font-heading text-base font-bold tracking-tight block leading-none">
              Presently
            </span>
            <span className="text-[11px] text-muted-foreground">
              Campus Attendance
            </span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150",
                  active
                    ? "bg-primary text-primary-foreground shadow-[0_6px_18px_-6px_rgba(124,92,255,0.55)]"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                {renderNavIcon(item.icon, "h-4 w-4 shrink-0")}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-border space-y-3">
          <div className="rounded-xl border border-border bg-background/60 dark:bg-[#0E0E15] p-3 space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-primary/15 border border-primary/30 text-primary font-heading text-xs font-bold flex items-center justify-center shrink-0">
                {getInitials(profile.full_name)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-heading text-xs font-semibold truncate">
                    {profile.full_name}
                  </span>
                  <RoleIcon className="h-3.5 w-3.5 text-primary shrink-0" />
                </div>
                <p className="text-[11px] text-muted-foreground truncate">
                  {profile.email}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <Badge variant={roleMeta.badgeVariant}>{roleMeta.label}</Badge>
              {profile.roll_number && (
                <span className="text-[11px] font-mono text-muted-foreground">
                  {profile.roll_number}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <div className="flex-1 flex justify-end">
              <SignOutButton />
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 h-14 border-b border-border bg-card/95 backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-xl bg-primary/15 border border-primary/35 text-primary flex items-center justify-center shrink-0">
            <PresentlyLogo className="h-4 w-4" />
          </div>
          <span className="font-heading text-base font-bold truncate">
            Presently
          </span>
          <Badge variant={roleMeta.badgeVariant}>{roleMeta.label}</Badge>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <ThemeToggle compact />
          <SignOutButton compact />
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 md:pl-64 pb-24 md:pb-10">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8 animate-fade-up">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-border bg-card/95 backdrop-blur-md px-2 py-1.5"
      >
        <div className="mx-auto max-w-md flex items-center justify-around gap-1">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-medium transition-colors flex-1 min-w-0",
                  active
                    ? "bg-primary/15 text-primary font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {renderNavIcon(item.icon, "h-4 w-4 shrink-0")}
                <span className="truncate max-w-full">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
