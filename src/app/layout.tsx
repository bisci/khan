import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ai Automation",
  description: "Private studio for the Ai Automation YouTube channel.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
