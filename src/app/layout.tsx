import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { TabBar } from "./tab-bar";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Discover", template: "%s" },
  description: "Swipe-based discovery tab (SDE intern assignment).",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="flex h-dvh flex-col overflow-hidden bg-neutral-100 text-neutral-900">
        {/* Mobile-first: full screen on phones, a centred phone-width column on desktop. */}
        <div className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col overflow-hidden bg-neutral-50 pt-[env(safe-area-inset-top)] sm:my-6 sm:rounded-3xl sm:shadow-xl sm:ring-1 sm:ring-black/5">
          <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
          <TabBar />
        </div>
      </body>
    </html>
  );
}
