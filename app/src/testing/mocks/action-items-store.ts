import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

import { ActionItem } from '@/types/api';
import { assertValidActionItemTransition } from '@/features/quality/domain/action-item-rules';

let testFilePath: string | undefined;
let loadedFilePath: string | undefined;
let actionItems = new Map<string, ActionItem>();
let writeQueue = Promise.resolve();

export class ActionItemConflictError extends Error {
  constructor(readonly latestActionItem: ActionItem) {
    super('Action item version conflict');
    this.name = 'ActionItemConflictError';
  }
}

export type ActionItemsStore = Readonly<{
  readActionItem: (batchId: string) => Promise<ActionItem | null>;
}>;

export const setActionItemsStorePathForTest = (filePath: string) => {
  testFilePath = filePath;
};

export const getActionItemsStorePathForTest = () => {
  if (!testFilePath) {
    throw new Error('The action items store test path is not configured.');
  }

  return testFilePath;
};

export const createActionItemsStore = (
  filePath: string,
): ActionItemsStore => {
  return {
    readActionItem: async (batchId) => {
      const records = await readActionItems(filePath);

      return records.find((actionItem) => actionItem.batchId === batchId) ?? null;
    },
  };
};

export const reloadActionItemsStoreForTest = () => {
  loadedFilePath = undefined;
  actionItems = new Map();
};

const getStorePath = () =>
  testFilePath ??
  (process.env.MOCK_RUN_OWNER
    ? join(process.env.MOCK_RUN_OWNER, 'action-items.json')
    : resolve(process.cwd(), '..', '.scratch', 'action-items.json'));

const readActionItems = async (filePath: string): Promise<ActionItem[]> => {
  try {
    return JSON.parse(await readFile(filePath, 'utf8')) as ActionItem[];
  } catch (error) {
    if (
      error instanceof Error &&
      'code' in error &&
      error.code === 'ENOENT'
    ) {
      return [];
    }

    throw error;
  }
};

const loadActionItems = async () => {
  const filePath = getStorePath();

  if (loadedFilePath !== filePath) {
    actionItems = new Map(
      (await readActionItems(filePath)).map((actionItem) => [
        actionItem.batchId,
        actionItem,
      ]),
    );
    loadedFilePath = filePath;
  }

  return filePath;
};

const saveActionItems = async (
  filePath: string,
  nextActionItems: Map<string, ActionItem>,
) => {
  const temporaryPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;

  await mkdir(dirname(filePath), { recursive: true });

  try {
    await writeFile(
      temporaryPath,
      JSON.stringify([...nextActionItems.values()]),
    );
    await rename(temporaryPath, filePath);
  } catch (error) {
    await rm(temporaryPath, { force: true });
    throw error;
  }
};

const enqueueWrite = <T>(write: () => Promise<T>): Promise<T> => {
  const queuedWrite = writeQueue.then(write, write);

  writeQueue = queuedWrite.then(
    () => undefined,
    () => undefined,
  );

  return queuedWrite;
};

export const readActionItem = async (batchId: string) => {
  await loadActionItems();

  return actionItems.get(batchId) ?? null;
};

export const createActionItem = (
  input: Omit<ActionItem, 'status' | 'version' | 'updatedAt'>,
): Promise<ActionItem> =>
  enqueueWrite(async () => {
    const filePath = await loadActionItems();
    const actionItem: ActionItem = {
      ...input,
      status: 'open',
      version: 1,
      updatedAt: new Date().toISOString(),
    };
    const current = actionItems.get(actionItem.batchId);

    if (current) throw new ActionItemConflictError(current);

    const nextActionItems = new Map(actionItems);
    nextActionItems.set(actionItem.batchId, actionItem);
    await saveActionItems(filePath, nextActionItems);
    actionItems = nextActionItems;

    return actionItem;
  });

export const updateActionItem = (
  batchId: string,
  input: Pick<ActionItem, 'assignee' | 'content' | 'status'> & {
    expectedVersion: number;
  },
): Promise<ActionItem | null> =>
  enqueueWrite(async () => {
    const filePath = await loadActionItems();
    const current = actionItems.get(batchId) ?? null;

    if (!current) return null;
    if (current.version !== input.expectedVersion) {
      throw new ActionItemConflictError(current);
    }

    assertValidActionItemTransition(current.status, input.status);

    const actionItem: ActionItem = {
      batchId,
      assignee: input.assignee,
      content: input.content,
      status: input.status,
      version: current.version + 1,
      updatedAt: new Date().toISOString(),
    };
    const nextActionItems = new Map(actionItems);

    nextActionItems.set(batchId, actionItem);
    await saveActionItems(filePath, nextActionItems);
    actionItems = nextActionItems;

    return actionItem;
  });

export const resetActionItems = async () => {
  await writeQueue;
  reloadActionItemsStoreForTest();
  testFilePath = undefined;
  writeQueue = Promise.resolve();
};
