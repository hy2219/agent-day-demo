'use client';

import { useState, useSyncExternalStore } from 'react';
import { useNotifications } from '@repo/ui/notifications';

import {
  parseWarningThreshold,
  WarningThresholdError,
} from '@/features/quality/domain/quality-rules';

const defaultWarningThreshold = 4.5;
const warningThresholdStorageKey =
  'quality-dashboard.warning-threshold';

const readStoredWarningThreshold = () => {
  try {
    const storedThreshold = window.localStorage.getItem(
      warningThresholdStorageKey,
    );

    return storedThreshold === null
      ? defaultWarningThreshold
      : parseWarningThreshold(storedThreshold);
  } catch {
    return defaultWarningThreshold;
  }
};

const getServerWarningThreshold = () => defaultWarningThreshold;

const subscribeToWarningThreshold = (notify: () => void) => {
  window.addEventListener('storage', notify);

  return () => window.removeEventListener('storage', notify);
};

export const useWarningThreshold = () => {
  const storedWarningThreshold = useSyncExternalStore(
    subscribeToWarningThreshold,
    readStoredWarningThreshold,
    getServerWarningThreshold,
  );
  const [sessionWarningThreshold, setSessionWarningThreshold] =
    useState<number>();
  const [thresholdError, setThresholdError] = useState<string>();
  const { addNotification } = useNotifications();
  const warningThreshold =
    sessionWarningThreshold ?? storedWarningThreshold;

  const saveWarningThreshold = (input: string) => {
    try {
      const nextThreshold = parseWarningThreshold(input);

      setSessionWarningThreshold(nextThreshold);
      setThresholdError(undefined);
      try {
        window.localStorage.setItem(
          warningThresholdStorageKey,
          String(nextThreshold),
        );
      } catch {
        addNotification({
          type: 'error',
          title: '경고 기준 저장 실패',
          message:
            '경고 기준을 적용했지만 이 브라우저에 저장하지 못했습니다.',
        });
      }
      return true;
    } catch (error) {
      if (!(error instanceof WarningThresholdError)) throw error;
      setThresholdError(error.message);
      return false;
    }
  };

  return {
    saveWarningThreshold,
    thresholdError,
    warningThreshold,
  };
};
