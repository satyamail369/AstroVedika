import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AstroVedika | Thoughtful astrology consultations",
  description: "Discover your path with trusted astrologers. Find thoughtful guidance for life's biggest questions.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
