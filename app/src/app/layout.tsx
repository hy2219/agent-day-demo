import { ReactNode } from 'react';

import '@/styles/globals.css';

export const metadata = {
  title: '시험용 연결 확인',
};

const RootLayout = ({ children }: { children: ReactNode }) => {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
};

export default RootLayout;
