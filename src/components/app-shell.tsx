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
    <div className="min-h-screen text-foreground flex flex-col md:flex-row">
      {/* Desktop Frosted Sidebar */}
      <aside className="hidden md:flex md:w-72 md:flex-col md:fixed md:inset-y-0 md:p-4 z-30">
        <div className="flex flex-col flex-1 rounded-3xl border border-border bg-card backdrop-blur-2xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.45),0_18px_40px_-20px_rgba(8,28,30,0.35)] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14),0_20px_50px_-20px_rgba(0,0,0,0.75)] overflow-hidden">
          <div className="flex items-center gap-3 px-5 h-17 border-b border-border/70">
            <div className="h-10 w-10 rounded-2xl bg-[#0B2C2E] text-white dark:bg-white/15 dark:text-[#5EEAD4] flex items-center justify-center shadow-sm">
              <PresentlyLogo className="h-6 w-6" />
            </div>
            <div>
              <span className="font-heading text-lg font-bold tracking-tight">
                Presently
              </span>
              <p className="text-[11px] text-muted-foreground leading-none mt-0.5">
                Campus Attendance
              </p>
            </div>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium transition-all duration-200",
                    active
                      ? "bg-[#0B2C2E] text-white dark:bg-white dark:text-[#0B2C2E] shadow-md font-semibold"
                      : "text-foreground/75 hover:bg-white/45 dark:hover:bg-white/10 hover:text-foreground"
                  )}
                >
                  {renderNavIcon(item.icon, "h-4 w-4 shrink-0")}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="p-3.5 border-t border-border/70 space-y-3">
            <div className="rounded-2xl border border-border/70 bg-white/45 dark:bg-white/8 p-3.5 space-y-2">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-full bg-[#0B2C2E] text-white dark:bg-[#2DD4BF] dark:text-[#062022] font-heading text-xs font-bold flex items-center justify-center shrink-0">
                  {getInitials(profile.full_name)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-heading text-sm font-semibold truncate">
                      {profile.full_name}
                    </span>
                    <RoleIcon className="h-3.5 w-3.5 text-primary shrink-0" />
                  </div>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {profile.email}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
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
        </div>
      </aside>

      {/* Mobile Top Glass Header */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 h-16 border-b border-border/60 bg-card/80 backdrop-blur-2xl">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-full bg-[#0B2C2E] text-white dark:bg-white/15 dark:text-[#5EEAD4] flex items-center justify-center shrink-0">
            <PresentlyLogo className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-heading text-base font-bold truncate">
                Presently
              </span>
              <Badge
                variant={roleMeta.badgeVariant}
                className="text-[10px] px-2 py-0"
              >
                {roleMeta.label}
              </Badge>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle compact />
          <SignOutButton compact />
          <div
            title={profile.full_name}
            className="h-9 w-9 rounded-full bg-[#0B2C2E] text-white dark:bg-[#2DD4BF] dark:text-[#062022] font-heading text-xs font-bold flex items-center justify-center"
          >
            {getInitials(profile.full_name)}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 md:pl-72 pb-28 md:pb-12">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8 animate-fade-up">
          {children}
        </div>
      </main>

      {/* Mobile Floating Capsule Dock (Reference Style) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-4 inset-x-3 z-30 flex justify-center pointer-events-none"
      >
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-[#0B2C2E] dark:bg-[#07191B] border border-white/15 p-1.5 shadow-[0_18px_38px_-8px_rgba(6,24,26,0.75)] max-w-full overflow-x-auto">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-full transition-all duration-200 shrink-0",
                  active
                    ? "h-11 px-4 bg-white text-[#0B2C2E] font-semibold text-xs shadow-sm"
                    : "h-11 w-11 bg-white/90 text-[#0B2C2E] hover:bg-white"
                )}
              >
                {renderNavIcon(item.icon, "h-4 w-4 shrink-0")}
                {active && <span className="whitespace-nowrap">{item.label}</span>}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
