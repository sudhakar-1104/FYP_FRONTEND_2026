import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Medical RAG Frontend",
  description: "Multimodal Healthcare Agent UI",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      {/* Added a subtle gradient background that looks professional for medical apps */}
      <body className="bg-slate-50 text-slate-900 min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-50 via-white to-slate-50">
        {children}
      </body>
    </html>
  );
}