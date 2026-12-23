"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { DEMO_PASSWORD } from "@/lib/demo-data";
import { getDashboardPathForRole, type UserRole } from "@/types/database";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

const DEMO_QUICK_ACCOUNTS = [
  {
    label: "Master Admin",
    email: "master@presently.edu",
    hint: "Full control",
    accent: "border-primary/35 hover:border-primary",
  },
  {
    label: "Teacher",
    email: "teacher1@presently.edu",
    hint: "CS-4A & Systems",
    accent: "border-[#C6F432]/30 hover:border-[#C6F432]/70",
  },
  {
    label: "Student (Great)",
    email: "student1@presently.edu",
    hint: "90%+ attendance",
    accent: "border-[#C6F432]/30 hover:border-[#C6F432]/70",
  },
  {
    label: "Student (Low)",
    email: "student3@presently.edu",
    hint: "<75% alert",
    accent: "border-[#FF5C7A]/30 hover:border-[#FF5C7A]/70",
  },
];

export function LoginForm({
  isConfigured,
  initialError,
}: {
  isConfigured: boolean;
  initialError?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(
    initialError === "account_disabled"
      ? "Your account is inactive or lacks a profile. Contact your Master Admin."
      : null
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isConfigured) return;

    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (authError || !data.user) {
        setError(authError?.message ?? "Invalid email or password.");
        setLoading(false);
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", data.user.id)
        .single();

      if (profileError || !profile) {
        await supabase.auth.signOut();
        setError(
          "No profile found for this user. Ensure the database schema & seed script have been applied."
        );
        setLoading(false);
        return;
      }

      if (!profile.is_active) {
        await supabase.auth.signOut();
        setError("This account has been deactivated by the Master Admin.");
        setLoading(false);
        return;
      }

      const target = getDashboardPathForRole(profile.role as UserRole);
      router.replace(target);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to sign in right now."
      );
      setLoading(false);
    }
  }

  function fillDemoAccount(demoEmail: string) {
    setEmail(demoEmail);
    setPassword(DEMO_PASSWORD);
    setError(null);
  }

  return (
    <div className="w-full max-w-md space-y-5 animate-fade-up">
      {/* Brand Header */}
      <div className="text-center space-y-2.5">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-gradient-to-br from-primary/25 to-primary/5 border border-primary/40 flex items-center justify-center text-primary shadow-[0_0_36px_-6px_rgba(124,92,255,0.6)]">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <h1 className="font-heading text-3xl font-bold tracking-tight">
          Presently
        </h1>
        <p className="text-sm text-muted-foreground">
          Modern college attendance tracking · Sign in by institutional role
        </p>
      </div>

      {!isConfigured && (
        <Card className="border-amber-500/40 bg-amber-500/10">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2 text-amber-400">
              <AlertCircle className="h-4 w-4" />
              Supabase Configuration Required
            </CardTitle>
            <CardDescription>
              Add your Supabase credentials to <code>.env.local</code>, run{" "}
              <code>supabase/setup.sql</code> in the Supabase SQL Editor, and
              execute <code>npm run seed</code>.
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <Card className="border-border/90 shadow-2xl">
        <CardHeader>
          <CardTitle>Sign in</CardTitle>
          <CardDescription>
            You will be redirected automatically based on your role.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="name@presently.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  className="pl-10"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="pl-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-[#FF5C7A]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <Button
              type="submit"
              className="w-full"
              size="lg"
              disabled={loading || !isConfigured}
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                "Sign in to Presently"
              )}
            </Button>
          </form>

          <p className="text-center text-xs text-muted-foreground">
            No public sign-up. Accounts are created by the Master Admin.
          </p>
        </CardContent>
      </Card>

      {/* Demo Accounts Quick-Fill for Testing */}
      <Card className="border-border/80 bg-card/85">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#C6F432]" />
              Demo Accounts
            </CardTitle>
            <Badge variant="secondary" className="text-[11px] font-mono">
              Pass: {DEMO_PASSWORD}
            </Badge>
          </div>
          <CardDescription className="text-xs">
            Tap any role below to pre-fill credentials.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2">
          {DEMO_QUICK_ACCOUNTS.map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => fillDemoAccount(acc.email)}
              className={`text-left rounded-xl border bg-background/70 dark:bg-[#101018] px-3 py-2.5 hover:bg-primary/5 transition-all duration-150 cursor-pointer ${acc.accent}`}
            >
              <div className="text-xs font-semibold text-foreground">
                {acc.label}
              </div>
              <div className="text-[11px] text-muted-foreground truncate">
                {acc.hint}
              </div>
            </button>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
