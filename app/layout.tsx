import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TGame: Ma Sói — Chơi Ma Sói Online",
  description:
    "Chơi Ma Sói online cùng bạn bè với voice chat và quản trò tự động. Tạo phòng, mời bạn bè và bắt đầu ngay!",
  keywords: [
    "ma sói",
    "ma sói online",
    "tgame",
    "board game online",
    "werewolf",
    "voice chat",
  ],
  openGraph: {
    title: "TGame: Ma Sói — Chơi Ma Sói Online",
    description:
      "Chơi Ma Sói online cùng bạn bè với voice chat và quản trò tự động.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600;700;900&family=Inter:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
