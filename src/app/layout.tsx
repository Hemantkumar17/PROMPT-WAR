import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";

export const metadata: Metadata = {
  title: "PROMPT WAR | Think. Play. Attack. Defend. Conquer.",
  description: "College-level futuristic AI & Coding esports competition.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className="min-h-screen bg-[#050814] text-slate-100 antialiased bg-cover bg-center bg-fixed"
        style={{ backgroundImage: "linear-gradient(rgba(5, 8, 20, 0.42), rgba(5, 8, 20, 0.55)), url('/images/bg.jpg')" }}
      >
        <Navbar />
        <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
