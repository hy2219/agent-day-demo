import { ChatWidget } from '@repo/ui/chat-widget';
import type { ReactNode } from 'react';

import '@/styles/globals.css';

export const metadata = {
  title: '생산 품질 대시보드',
};

const RootLayout = ({ children }: { children: ReactNode }) => {
  return (
    <html lang="ko">
      <body className="bg-background font-sans text-foreground">
        {children}
        <ChatWidget />
      </body>
    </html>
  );
};

export default RootLayout;
