import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import Script from "next/script";
import { Suspense } from "react";
import { getSession } from "@/lib/auth";
import { getDictionary, getServerLocale } from "@/lib/i18n/server";
import { APPLE_SPLASH_SCREENS } from "@/lib/splash-screens";
import { SCENE_BOOTSTRAP_SCRIPT } from "@/lib/scene";
import { THEME_BOOTSTRAP_SCRIPT } from "@/lib/theme-script";
import { resolveViewport } from "@/lib/viewport";
import { ThemeProvider } from "@/components/ThemeProvider";
import { I18nProvider } from "@/components/I18nProvider";
import RouteLoadingOverlay from "@/components/RouteLoadingOverlay";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import SceneBackground from "@/components/scene/SceneBackground";
import "./globals.css";
import "./scene.css";

const CRITICAL_BACKGROUND_CSS = `
html { background: #F3F8FC; }
html[data-mode='dark'], html.dark { background: #101820; }
@media (prefers-color-scheme: dark) {
  html:not([data-mode='light']) { background: #101820; }
}
`;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  const dict = getDictionary(locale);
  return {
    title: dict.common.metaTitle,
    description: dict.common.metaDescription,
    applicationName: dict.common.appName,
    manifest: "/manifest.webmanifest",
    appleWebApp: {
      capable: true,
      title: dict.common.appName,
      statusBarStyle: "default",
      startupImage: APPLE_SPLASH_SCREENS.map((screen) => ({
        url: screen.src,
        media: screen.media,
      })),
    },
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "any" },
        { url: "/icon.svg", type: "image/svg+xml" },
        { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
    other: {
      "apple-mobile-web-app-capable": "yes",
    },
  };
}

export async function generateViewport(): Promise<Viewport> {
  const headerStore = await headers();
  return {
    ...resolveViewport(
      headerStore.get("user-agent"),
      headerStore.get("sec-ch-ua-mobile"),
    ),
    themeColor: [
      { media: "(prefers-color-scheme: light)", color: "#2B7BB9" },
      { media: "(prefers-color-scheme: dark)", color: "#101820" },
    ],
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getSession();
  const locale = await getServerLocale();

  return (
    <html lang={locale} suppressHydrationWarning data-has-scene="true" data-scene="home">
      <body>
        <style dangerouslySetInnerHTML={{ __html: CRITICAL_BACKGROUND_CSS }} />
        <Script id="kidrewards-theme-bootstrap" strategy="beforeInteractive">
          {THEME_BOOTSTRAP_SCRIPT}
        </Script>
        <Script id="kidrewards-scene-bootstrap" strategy="beforeInteractive">
          {SCENE_BOOTSTRAP_SCRIPT}
        </Script>
        <I18nProvider initialLocale={locale} userId={session?.id ?? null}>
          <ThemeProvider
            signedIn={Boolean(session)}
            initialTheme={session?.theme}
            initialColorMode={session?.colorMode}
          >
            <SceneBackground />
            {children}
            <Suspense fallback={null}>
              <RouteLoadingOverlay />
            </Suspense>
          </ThemeProvider>
        </I18nProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
