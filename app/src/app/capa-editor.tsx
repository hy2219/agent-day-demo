'use client';

import { Button } from '@repo/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@repo/ui/dialog';
import { Label } from '@repo/ui/form';
import { Textarea } from '@repo/ui/textarea';
import { useRef, useState, type FormEvent } from 'react';

import type { CapaRecord } from '@/lib/capa';

const empty: CapaRecord = { problem: '', cause: '', action: '' };
const fields = [['problem', '문제'], ['cause', '원인'], ['action', '조치 내용']] as const;

export function CapaEditor({ batchId }: { batchId: string }) {
  const [open, setOpen] = useState(false);
  const [record, setRecord] = useState(empty);
  const [state, setState] = useState<'loading' | 'ready' | 'saving' | 'unavailable'>('unavailable');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const pendingLoad = useRef<AbortController | null>(null);
  const url = `/api/capa/${encodeURIComponent(batchId)}`;

  async function load() {
    pendingLoad.current?.abort();
    const controller = new AbortController();
    pendingLoad.current = controller;
    setRecord(empty);
    setError('');
    setSaved(false);
    setState('loading');
    try {
      const response = await fetch(url, {
        cache: 'no-store', signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setRecord(body.record ?? empty);
      setState('ready');
    } catch (cause) {
      if (controller.signal.aborted) return;
      console.error('CAPA load failed', cause);
      setError('조치를 불러오지 못했습니다. 다시 시도해 주세요.');
      setState('unavailable');
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    setError('');
    if (fields.some(([name]) => !record[name].trim())) {
      setError('문제·원인·조치 내용을 모두 입력해 주세요.');
      return;
    }
    setState('saving');
    try {
      const response = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
        signal: AbortSignal.timeout(8000),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setRecord(body.record);
      setSaved(true);
    } catch (cause) {
      console.error('CAPA save failed', cause);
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
        <Button size="sm" variant="outline" className="px-1 sm:px-3" aria-label={`${batchId} 시정조치 열기`}>조치 열기</Button>
      </DialogTrigger>
      <DialogContent closeLabel="시정조치 닫기" className="max-h-dvh w-[calc(100%-2rem)] overflow-y-auto rounded-lg">
        <DialogHeader>
          <DialogTitle>시정조치 · {batchId}</DialogTitle>
          <DialogDescription>배치당 한 건을 남깁니다. 다시 저장하면 기존 기록을 수정합니다.</DialogDescription>
        </DialogHeader>
        {state === 'loading' && <p role="status">기록을 불러오는 중입니다…</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {state === 'unavailable' && <Button type="button" onClick={() => void load()}>다시 불러오기</Button>}
        {(state === 'ready' || state === 'saving') && (
          <form onSubmit={save} className="grid gap-3">
            {fields.map(([name, label]) => (
              <div key={name} className="grid gap-2">
                <Label htmlFor={`${batchId}-${name}`}>{label}</Label>
                <Textarea id={`${batchId}-${name}`} value={record[name]} required maxLength={4000}
                  rows={2} disabled={state === 'saving'} onChange={(event) => {
                    setSaved(false);
                    setRecord({ ...record, [name]: event.target.value });
                  }} />
              </div>
            ))}
            {saved && <p role="status" className="text-sm">시정조치를 저장했습니다.</p>}
            <Button type="submit" disabled={state === 'saving'}>{state === 'saving' ? '저장 중…' : '시정조치 저장'}</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
