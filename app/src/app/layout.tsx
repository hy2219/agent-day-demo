import { ReactNode } from 'react';

import '@/styles/globals.css';
import { AppProvider } from './provider';

export const metadata = {
  title: '시험용 연결 확인',
};

const RootLayout = ({ children }: { children: ReactNode }) => {
  return (
    <html lang="ko">
      <body>
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
};

export default RootLayout;
