import { render as rtlRender, RenderOptions } from '@testing-library/react';
import { ReactElement } from 'react';

import { AppProvider } from '@/app/provider';

export const renderApp = (
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>,
) => rtlRender(ui, { wrapper: AppProvider, ...options });

export * from '@testing-library/react';
