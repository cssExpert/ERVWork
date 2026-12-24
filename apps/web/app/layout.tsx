import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { PRODUCT_NAME } from "@ervwork/config/brand";
import { env } from "@ervwork/config";
import { Providers } from "@/components/providers";
import "@ervwork/ui/globals.css";

const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter" });

/** Every route is private or transactional until the public site exists, so indexing is off by default. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: new URL(env().APP_URL),
    title: { default: PRODUCT_NAME, template: `%s · ${PRODUCT_NAME}` },
    description: "Plan, track and record your team's work in one workspace.",
    applicationName: PRODUCT_NAME,
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#eceef2" }, { media: "(prefers-color-scheme: dark)", color: "#1f1f21" }],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" suppressHydrationWarning className={inter.variable}>
      <body><Providers nonce={nonce}>{children}</Providers></body>
    </html>
  );
}
