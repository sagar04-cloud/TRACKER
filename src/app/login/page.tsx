import { redirect } from "next/navigation";
import { getCurrentUserProfile } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { getDashboardPathForRole } from "@/types/database";
import { LoginForm } from "@/components/login-form";
import { ThemeToggle } from "@/components/theme-toggle";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const configured = isSupabaseConfigured();
  if (configured) {
    const profile = await getCurrentUserProfile();
    if (profile) {
      redirect(getDashboardPathForRole(profile.role));
    }
  }

  const params = await searchParams;

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-4 py-10 overflow-hidden bg-background">
      {/* Ambient violet glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-40 left-1/2 -translate-x-1/2 h-96 w-[36rem] rounded-full bg-primary/15 blur-[120px]"
      />
      <div className="absolute top-4 right-4 z-10">
        <ThemeToggle />
      </div>
      <main className="relative z-10 w-full flex justify-center">
        <LoginForm isConfigured={configured} initialError={params.error} />
      </main>
    </div>
  );
}
