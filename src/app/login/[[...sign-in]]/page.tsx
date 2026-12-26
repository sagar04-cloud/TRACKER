import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import { SignIn } from "@clerk/nextjs";
import { AlertCircle } from "lucide-react";
import { getCurrentUserProfile, isClerkConfigured } from "@/lib/auth";
import { DEMO_PASSWORD } from "@/lib/demo-data";
import { getDashboardPathForRole } from "@/types/database";
import { ThemeToggle } from "@/components/theme-toggle";
import { PresentlyLogo } from "@/components/presently-logo";
import { SignOutButton } from "@/components/sign-out-button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const clerkReady = isClerkConfigured();

  if (clerkReady) {
    const { userId } = await auth();
    if (userId) {
      const profile = await getCurrentUserProfile();
      if (profile) {
        redirect(getDashboardPathForRole(profile.role));
      }

      const clerkUser = await currentUser();
      const signedInEmail =
        clerkUser?.emailAddresses.find(
          (e) => e.id === clerkUser.primaryEmailAddressId
        )?.emailAddress ??
        clerkUser?.emailAddresses[0]?.emailAddress ??
        "unknown email";

      return (
        <div className="relative min-h-screen flex flex-col items-center justify-center px-4 py-10">
          <div className="absolute top-4 right-4 z-10">
            <ThemeToggle />
          </div>
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-[#be123c] dark:text-[#FF7A93]">
                <AlertCircle className="h-5 w-5" />
                Account Not Linked or Inactive
              </CardTitle>
              <CardDescription className="space-y-2 pt-1">
                <span className="block">
                  Signed in as <strong>{signedInEmail}</strong>, which has no
                  active Presently profile.
                </span>
                <span className="block">
                  Sign out and sign in with an institutional account provisioned
                  by your Master Admin (e.g. <code>master@presently.edu</code>,{" "}
                  <code>teacher1@presently.edu</code>, or{" "}
                  <code>student1@presently.edu</code>).
                </span>
              </CardDescription>
            </CardHeader>
            <CardContent className="flex justify-end">
              <SignOutButton />
            </CardContent>
          </Card>
        </div>
      );
    }
  }

  return (
    <div className="relative min-h-screen bg-background flex flex-col items-center justify-center px-4 py-10 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_60%_55%_at_50%_0%,rgba(124,92,255,0.2),transparent)]"
      />
      <div className="absolute top-4 right-4 z-10">
        <ThemeToggle />
      </div>

      <main className="relative z-10 w-full max-w-md flex flex-col items-center gap-5 animate-fade-up">
        <div className="text-center space-y-2">
          <div className="mx-auto h-13 w-13 rounded-2xl bg-primary/15 border border-primary/35 text-primary flex items-center justify-center shadow-[0_0_28px_-6px_rgba(124,92,255,0.55)]">
            <PresentlyLogo className="h-7 w-7" />
          </div>
          <h1 className="font-heading text-3xl font-bold tracking-tight">
            Presently
          </h1>
          <p className="text-sm text-muted-foreground">
            College Attendance Tracking · Sign in with your institutional account
          </p>
        </div>

        {!clerkReady ? (
          <Card className="w-full border-amber-500/40 bg-amber-500/10">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2 text-amber-700 dark:text-amber-300">
                <AlertCircle className="h-4 w-4" />
                Clerk Keys Required
              </CardTitle>
              <CardDescription className="space-y-2">
                <span className="block">
                  Add your Clerk keys to <code>.env.local</code>:
                </span>
                <code className="block text-xs p-2.5 rounded-xl bg-black/20">
                  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...
                  <br />
                  CLERK_SECRET_KEY=sk_...
                </code>
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <SignIn
            routing="path"
            path="/login"
            fallbackRedirectUrl="/"
            appearance={{
              elements: {
                rootBox: "w-full flex justify-center",
                cardBox:
                  "w-full rounded-2xl border border-border bg-card shadow-xl",
                card: "bg-transparent shadow-none",
                headerTitle: "font-heading text-foreground",
                headerSubtitle: "text-muted-foreground",
                formFieldLabel: "text-foreground",
                formFieldInput:
                  "rounded-xl border-input bg-background/70 dark:bg-[#0E0E15] text-foreground",
                formButtonPrimary:
                  "rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold",
                footerAction: "hidden",
                footer: "hidden",
              },
            }}
          />
        )}

        <Card className="w-full">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                Demo Institutional Accounts
              </CardTitle>
              <Badge variant="secondary" className="text-[11px] font-mono">
                {DEMO_PASSWORD}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground space-y-1">
            <p>
              <strong className="text-foreground">Master Admin:</strong>{" "}
              <code>master@presently.edu</code>
            </p>
            <p>
              <strong className="text-foreground">Teacher:</strong>{" "}
              <code>teacher1@presently.edu</code>
            </p>
            <p>
              <strong className="text-foreground">Students:</strong>{" "}
              <code>student1@presently.edu</code> ..{" "}
              <code>student6@presently.edu</code>
            </p>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          No public sign-up. Accounts are provisioned by your Master Admin.
        </p>
      </main>
    </div>
  );
}
