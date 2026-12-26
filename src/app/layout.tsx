import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Presently — College Attendance Tracker",
  description:
    "Mobile-first college attendance tracking for students, teachers, and administrators.",
};

export const viewport: Viewport = {
  themeColor: "#F5F6FA",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const clerkPublishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${spaceGrotesk.variable} h-full antialiased`}
    >
      <body className="min-h-full text-foreground flex flex-col selection:bg-primary/20 selection:text-foreground">
        {clerkPublishableKey ? (
          <ClerkProvider
            publishableKey={clerkPublishableKey}
            signInUrl="/login"
            signInFallbackRedirectUrl="/"
            afterSignOutUrl="/login"
            appearance={{
              theme: "clerk",
              captcha: { theme: "light" },
              variables: {
                colorPrimary: "#6246EA",
                colorPrimaryForeground: "#FFFFFF",
                colorBackground: "#FFFFFF",
                colorForeground: "#11131E",
                colorMuted: "#F1F2F8",
                colorMutedForeground: "#5F637A",
                colorInput: "#F5F6FA",
                colorInputForeground: "#11131E",
                colorNeutral: "#11131E",
                colorBorder: "#E2E5F1",
                borderRadius: "0.75rem",
              },
            }}
          >
            {children}
          </ClerkProvider>
        ) : (
          children
        )}
      </body>
    </html>
  );
}
