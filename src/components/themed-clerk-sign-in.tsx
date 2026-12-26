"use client";

import { SignIn } from "@clerk/nextjs";

export function ThemedClerkSignIn() {
  return (
    <SignIn
      routing="path"
      path="/login"
      fallbackRedirectUrl="/"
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
          colorRing: "rgba(98, 70, 234, 0.25)",
          colorDanger: "#E11D48",
          borderRadius: "0.75rem",
        },
        elements: {
          rootBox: "w-full flex justify-center",
          cardBox: "w-full rounded-2xl border border-border bg-white shadow-none",
          card: "bg-white text-[#11131E] shadow-none",
          headerTitle: "font-heading text-[#11131E]",
          headerSubtitle: "text-[#5F637A]",
          socialButtonsBlockButton:
            "border border-border bg-white text-[#11131E] hover:bg-secondary transition-colors",
          dividerLine: "bg-border",
          formFieldLabel: "text-[#11131E]",
          formFieldInput: "border border-input bg-[#F5F6FA] text-[#11131E]",
          formButtonPrimary: "bg-[#6246EA] text-white font-semibold shadow-none",
          footerAction: "hidden",
          footer: "hidden",
        },
      }}
    />
  );
}
