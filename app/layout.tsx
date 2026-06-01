import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Sidebar } from "../components/sidebar";
import { AccessCodeModal } from "../components/access-code-modal";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Paper Reference Evaluate System",
  description: "A system for evaluating paper references",
};

export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <AccessCodeModal />
        <div className="flex h-screen bg-md-surface overflow-hidden">
          <Sidebar />
          <main className="flex-1 p-12 overflow-y-auto">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}

