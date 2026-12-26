import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import { AlertCircle, KeyRound } from "lucide-react";
import { getCurrentUserProfile, isClerkConfigured } from "@/lib/auth";
import { DEMO_PASSWORD } from "@/lib/demo-data";
import { getDashboardPathForRole } from "@/types/database";
import { PresentlyLogo } from "@/components/presently-logo";
import { SignOutButton } from "@/components/sign-out-button";
import { ThemedClerkSignIn } from "@/components/themed-clerk-sign-in";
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
        <div className="relative min-h-screen bg-background flex flex-col items-center justify-center px-4 py-10">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-[#be123c]">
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
                  by your Master Admin.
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
    <div className="relative min-h-screen bg-background flex flex-col items-center justify-center px-4 py-10">
      <main className="w-full max-w-md flex flex-col items-center gap-5 animate-fade-up">
        <div className="text-center space-y-2">
          <div className="mx-auto h-11 w-11 rounded-xl bg-primary/12 border border-primary/25 text-primary flex items-center justify-center">
            <PresentlyLogo className="h-6 w-6" />
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">
            Presently
          </h1>
          <p className="text-sm text-muted-foreground">
            Sign in with your institutional account
          </p>
        </div>

        {!clerkReady ? (
          <Card className="w-full border-amber-500/40 bg-amber-500/10">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2 text-amber-700">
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
          <ThemedClerkSignIn />
        )}

        <details className="w-full rounded-xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
          <summary className="flex items-center justify-between cursor-pointer font-medium text-foreground select-none">
            <span className="inline-flex items-center gap-1.5">
              <KeyRound className="h-3.5 w-3.5 text-primary" />
              Demo Institutional Credentials
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">
              {DEMO_PASSWORD}
            </span>
          </summary>
          <div className="mt-2.5 pt-2.5 border-t border-border space-y-1">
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
          </div>
        </details>

        <p className="text-center text-xs text-muted-foreground">
          Accounts are provisioned by your institution&apos;s Master Admin.
        </p>
      </main>
    </div>
  );
}
