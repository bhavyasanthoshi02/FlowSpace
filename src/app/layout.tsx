import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import type { ReactNode } from "react";
import { QueryProvider } from "@/components/common/QueryProvider";
import { AppShell } from "@/components/layout/AppShell";
import { APP_IDENTITY } from "@/constants/navigation";
import "@/styles/tokens.css";
import "@/styles/globals.css";

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-nunito",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${APP_IDENTITY.name} — ${APP_IDENTITY.tagline}`,
    template: `%s | ${APP_IDENTITY.name}`,
  },
  description:
    "Flowspace is a personal productivity and academic workspace application.",
  icons: {
    icon: "/flowspace-logo.png",
  },
};

interface RootLayoutProps {
  children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en" className={nunito.variable}>
      <body>
        <QueryProvider>
          <AppShell>{children}</AppShell>
        </QueryProvider>
      </body>
    </html>
  );
}
