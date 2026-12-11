import { connectionHandlers } from './connection';
import { qualityHandlers } from './quality';

export const handlers = [...connectionHandlers, ...qualityHandlers];
