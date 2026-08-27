import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KidRewards - Points & Rewards Management",
  description: "A fun way to manage points and rewards for your kids.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
