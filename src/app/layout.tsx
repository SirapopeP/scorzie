import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import Script from "next/script";
import { getSession } from "@/lib/auth";
import { THEME_BOOTSTRAP_SCRIPT } from "@/lib/theme-script";
import { resolveViewport } from "@/lib/viewport";
import { ThemeProvider } from "@/components/ThemeProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "KidRewards - Points & Rewards Management",
  description: "A fun way to manage points and rewards for your kids.",
};

export async function generateViewport(): Promise<Viewport> {
  const headerStore = await headers();
  return resolveViewport(
    headerStore.get("user-agent"),
    headerStore.get("sec-ch-ua-mobile"),
  );
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getSession();

  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Script id="kidrewards-theme-bootstrap" strategy="beforeInteractive">
          {THEME_BOOTSTRAP_SCRIPT}
        </Script>
        <ThemeProvider
          signedIn={Boolean(session)}
          initialTheme={session?.theme}
          initialColorMode={session?.colorMode}
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
