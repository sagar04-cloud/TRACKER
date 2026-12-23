"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  BookOpenCheck,
  CalendarCheck2,
  CheckCircle2,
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
    <div className="min-h-screen bg-background text-foreground flex flex-col md:flex-row">
      {/* Ambient top glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-40 right-0 h-80 w-96 rounded-full bg-primary/10 blur-[130px] -z-0"
      />

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-68 md:flex-col md:fixed md:inset-y-0 border-r border-border bg-card/90 backdrop-blur-xl z-30">
        <div className="flex items-center gap-3 px-6 h-16 border-b border-border">
          <div className="h-9 w-9 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary shadow-[0_0_20px_-4px_rgba(124,92,255,0.45)]">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <span className="font-heading text-lg font-bold tracking-tight">
              Presently
            </span>
            <p className="text-[11px] text-muted-foreground leading-none">
              Campus Attendance
            </p>
          </div>
        </div>

        <nav className="flex-1 px-3.5 py-5 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200",
                  active
                    ? "bg-primary text-primary-foreground shadow-[0_6px_20px_-4px_rgba(124,92,255,0.5)]"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                {renderNavIcon(item.icon, "h-4 w-4 shrink-0")}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border space-y-3">
          <div className="rounded-2xl bg-secondary/75 border border-border/60 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-heading text-sm font-semibold truncate">
                {profile.full_name}
              </span>
              <RoleIcon className="h-4 w-4 text-primary shrink-0" />
            </div>
            <p className="text-xs text-muted-foreground truncate">
              {profile.email}
            </p>
            <div className="flex items-center gap-2 pt-0.5 flex-wrap">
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
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 h-15 border-b border-border bg-card/90 backdrop-blur-xl">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary shrink-0">
            <CheckCircle2 className="h-4 w-4" />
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
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 md:pl-68 pb-24 md:pb-12">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8 animate-fade-up">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-border bg-card/95 backdrop-blur-xl px-2 py-1.5"
      >
        <div className="mx-auto max-w-lg flex items-center justify-around gap-1">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition-all duration-200 flex-1 max-w-[96px]",
                  active
                    ? "bg-primary/15 text-primary font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {renderNavIcon(item.icon, "h-4 w-4")}
                <span className="truncate max-w-full">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
