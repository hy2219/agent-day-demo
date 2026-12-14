'use client';

import { Button } from '@repo/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@repo/ui/dialog';
import { Label } from '@repo/ui/form';
import { Textarea } from '@repo/ui/textarea';
import { useRef, useState, type FormEvent } from 'react';

export function ImprovementRequestEditor({ batchId }: { batchId: string }) {
  const [open, setOpen] = useState(false);
  const [requestText, setRequestText] = useState('');
  const [state, setState] = useState<'loading' | 'ready' | 'saving' | 'unavailable'>('unavailable');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const pendingLoad = useRef<AbortController | null>(null);
  const url = `/api/supplier-improvement-requests/${encodeURIComponent(batchId)}`;
  const fieldId = `${batchId}-request`;

  async function load() {
    pendingLoad.current?.abort();
    const controller = new AbortController();
    pendingLoad.current = controller;
    setError('');
    setSaved(false);
    setState('loading');
    try {
      const response = await fetch(url, {
        cache: 'no-store',
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
      });
      if (!response.ok) throw new Error(`Improvement request load: ${response.status}`);
      const { record } = await response.json();
      if (record !== null && typeof record?.requestText !== 'string') throw new Error('Invalid improvement request');
      if (controller.signal.aborted) return;
      setRequestText(record?.requestText ?? '');
      setState('ready');
    } catch (cause) {
      if (controller.signal.aborted) return;
      console.error('Improvement request load failed', cause);
      setError('개선 요청을 불러오지 못했습니다. 다시 시도해 주세요.');
      setState('unavailable');
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSaved(false);
    const text = requestText.trim();
    if (!text) {
      setError('요청 내용을 입력해 주세요.');
      return;
    }
    setState('saving');
    try {
      const response = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestText: text }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error(`Improvement request save: ${response.status}`);
      const { record } = await response.json();
      if (typeof record?.requestText !== 'string') throw new Error('Missing saved improvement request');
      setRequestText(record.requestText);
      setSaved(true);
    } catch (cause) {
      console.error('Improvement request save failed', cause);
      setError('저장을 확인하지 못했습니다. 입력한 내용은 그대로 두었습니다.');
    } finally {
      setState('ready');
    }
  }

  return (
    <Dialog open={open} onOpenChange={(value) => {
      if (state === 'saving') return;
      setOpen(value);
      if (value) void load();
      else pendingLoad.current?.abort();
    }}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="px-1 sm:px-3" aria-label={`${batchId} 공급사 개선 요청 열기`}>
          요청 열기
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel="개선 요청 닫기" className="max-h-dvh w-[calc(100%-2rem)] overflow-y-auto rounded-lg">
        <DialogHeader className="px-3">
          <DialogTitle>공급사 개선 요청 · {batchId}</DialogTitle>
          <DialogDescription>배치당 한 건을 내부에 남깁니다. 다시 저장하면 기존 기록을 수정합니다.</DialogDescription>
        </DialogHeader>
        {state === 'loading' && <p role="status">개선 요청을 불러오는 중입니다…</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {state === 'unavailable' && <Button type="button" onClick={() => void load()}>다시 불러오기</Button>}
        {(state === 'ready' || state === 'saving') && (
          <form onSubmit={save} className="grid gap-3">
            <div className="grid gap-2">
              <Label htmlFor={fieldId}>요청 내용</Label>
              <Textarea id={fieldId} value={requestText} required maxLength={4000} rows={4}
                disabled={state === 'saving'} onChange={(event) => {
                  setSaved(false);
                  setRequestText(event.target.value);
                }} />
            </div>
            {saved && <p role="status" className="text-sm">개선 요청을 저장했습니다.</p>}
            <Button type="submit" disabled={state === 'saving'}>
              {state === 'saving' ? '저장 중…' : '개선 요청 저장'}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
