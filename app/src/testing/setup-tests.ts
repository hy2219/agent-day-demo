import '@testing-library/jest-dom/vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest';

import { server } from './mocks/server';
import {
  resetActionItems,
  setActionItemsStorePathForTest,
} from './mocks/action-items-store';

let actionItemsTestDirectory: string;

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
beforeEach(async () => {
  actionItemsTestDirectory = await mkdtemp(
    join(tmpdir(), 'action-items-test-'),
  );
  setActionItemsStorePathForTest(
    join(actionItemsTestDirectory, 'action-items.json'),
  );
});
afterEach(async () => {
  server.resetHandlers();
  await resetActionItems();
  await rm(actionItemsTestDirectory, { recursive: true, force: true });
});
afterAll(() => server.close());
