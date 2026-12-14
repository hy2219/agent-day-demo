'use client';

import type { Spec } from '@json-render/core';
import { MessageCircle } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { Button } from '../button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '../dialog';
import { GenerativeView } from '../generative-view';
import { Input } from '../input';

type Message = { question: string; spec?: Spec; error?: string };

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) end.current?.scrollIntoView({ block: 'nearest' });
  }, [messages, open]);

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (!text || busy) return;
    setBusy(true);
    setQuestion('');
    setMessages((current) => [...current, { question: text }]);
    let answer: Message;
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: text, history: messages.slice(-6).map((message) => message.question) }),
        signal: AbortSignal.timeout(90000),
      });
      const body: { spec?: Spec; error?: string } = await response.json();
      if (!response.ok || !body.spec) throw new Error(body.error ?? 'Missing answer');
      answer = { question: text, spec: body.spec };
    } catch (error) {
      console.error('Quality chat request failed', error);
      answer = { question: text, error: '답을 불러오지 못했습니다. 잠시 후 다시 질문해 주세요.' };
    }
    setMessages((current) => [...current.slice(0, -1), answer]);
    setBusy(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="icon" className="fixed bottom-4 right-4 z-40 size-12 rounded-full shadow-lg sm:bottom-6 sm:right-6" aria-label="품질 챗봇 열기">
          <MessageCircle aria-hidden="true" className="size-5" />
        </Button>
      </DialogTrigger>
      <DialogContent placement="bottom-right" closeLabel="챗봇 닫기" className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden rounded-lg p-4">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle>품질 챗봇</DialogTitle>
          <DialogDescription>배치 번호, 위험 여부, 불량률과 품질점수를 물어보세요.</DialogDescription>
        </DialogHeader>
        <div className="grid max-h-96 min-h-0 content-start gap-3 overflow-y-auto" role="log" aria-label="품질 대화">
          {!messages.length && <p className="text-sm text-muted-foreground">예: 위험 배치는 몇 건인가요? 또는 위험 배치를 표로 보여 주세요.</p>}
          {messages.map((message, index) => (
            <div className="grid min-w-0 gap-2" key={index}>
              <p className="justify-self-end break-all rounded-lg bg-muted px-3 py-2 text-sm">{message.question}</p>
              {message.spec ? <GenerativeView spec={message.spec} /> : message.error
                ? <p role="alert" className="text-sm text-destructive">{message.error}</p>
                : <p role="status" className="text-sm text-muted-foreground">답을 준비하고 있습니다…</p>}
            </div>
          ))}
          <div ref={end} />
        </div>
        <form className="flex min-w-0 gap-2" onSubmit={ask}>
          <Input className="min-w-0" aria-label="품질 질문" placeholder="품질 자료에 대해 질문하세요" maxLength={400}
            value={question} onChange={(event) => setQuestion(event.target.value)} />
          <Button type="submit" disabled={busy || !question.trim()}>보내기</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
