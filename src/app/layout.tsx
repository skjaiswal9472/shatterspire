import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SHATTERSPIRE — 3D Sword Arena Game",
  description:
    "Fun 3D sword fighting game. Dodge red attacks to power up a super blast and beat every wave!",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
