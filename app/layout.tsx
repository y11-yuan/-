import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://your-name-creative-portfolio.peppy-mink-0382.chatgpt.site'),
  title: 'YOUR NAME — Creative Desktop',
  description: '欢迎来到我的像素数字岛屿：一个可以点击探索的复古桌面个人网站。',
  openGraph: {
    title: 'YOUR NAME — Creative Desktop',
    description: 'A clickable pixel island — 欢迎探索我的复古桌面个人网站。',
    images: ['/og.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'YOUR NAME — Creative Desktop',
    description: 'A clickable pixel island — 欢迎探索我的复古桌面个人网站。',
    images: ['/og.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
