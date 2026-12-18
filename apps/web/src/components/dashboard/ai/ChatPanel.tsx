'use client';

import { useEffect, useRef, useState } from 'react';
import { Badge, Button, Card, Spinner, Textarea } from '@medaster/design-system';
import type { AiConversation, AiMessage } from '@medaster/shared-types';
import { EMERGENCY_DISCLAIMER } from '@medaster/shared-types';
import { api, errorMessage } from '@/lib/api';
import { cn } from '@medaster/design-system';
import { formatDateTime } from '@/lib/format';

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      resolve(result.includes(',') ? result.split(',')[1] ?? '' : result);
    };
    reader.onerror = () => reject(new Error('Could not read the selected file'));
    reader.readAsDataURL(file);
  });
}

export function ChatPanel({
  conversation,
  onConversation,
}: {
  conversation: AiConversation | null;
  onConversation?: (conversation: AiConversation) => void;
}) {
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [input, setInput] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!conversation) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    api
      .listMessages(conversation.id)
      .then((items) => !cancelled && setMessages(items))
      .catch((err) => !cancelled && setError(errorMessage(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [conversation]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length]);

  async function send() {
    const content = input.trim();
    if (!content && files.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const attachments = await Promise.all(
        files.slice(0, 3).map(async (file) => ({
          kind: file.type.startsWith('image/') ? ('IMAGE' as const) : ('DOCUMENT' as const),
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          dataBase64: await fileToBase64(file),
        })),
      );

      const res = await api.sendMessage({
        ...(conversation ? { conversationId: conversation.id } : {}),
        content: content || 'Please look at the attached file.',
        ...(attachments.length ? { attachments } : {}),
      });

      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
      setInput('');
      setFiles([]);
      if (res.conversation) onConversation?.(res.conversation);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card padded={false} className="flex h-[640px] flex-col overflow-hidden">
      <div ref={scrollRef} className="flex-1 space-y-5 overflow-y-auto p-6">
        {loading ? (
          <div className="flex h-full items-center justify-center">
            <Spinner className="h-6 w-6" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <span className="relative flex h-20 w-20 items-center justify-center">
              <span
                aria-hidden
                className="absolute inset-0 rounded-full bg-gradient-to-br from-meda-lavender via-meda-powder to-meda-blush shadow-pastel"
              />
              <span aria-hidden className="absolute inset-0 animate-pulse-ring rounded-full bg-meda-primary/20" />
              <span className="relative flex h-14 w-14 animate-float-slow items-center justify-center rounded-full bg-white/85 text-2xl shadow-soft ring-1 ring-white/70">
                🩺
              </span>
            </span>
            <h3 className="font-display mt-4 text-base font-semibold text-meda-ink">Ask MEDASTER AI anything</h3>
            <p className="mt-2 max-w-md text-sm text-meda-ink-muted">
              It can explain a prescription, describe what a medicine is generally used for, or help
              you understand a symptom. It will not diagnose or prescribe.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {[
                'What is paracetamol usually used for?',
                'I have a headache and mild fever since yesterday',
                'Explain this prescription in simple words',
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setInput(sample)}
                  className="rounded-full border border-meda-ink/12 px-4 py-2 text-xs font-medium text-meda-ink-secondary transition hover:border-meda-primary hover:text-meda-green-deep"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message) => <MessageBubble key={message.id} message={message} />)
        )}

        {busy && (
          <div className="flex items-center gap-3 text-sm text-meda-ink-muted">
            <Spinner className="h-4 w-4" /> MEDASTER AI is thinking…
          </div>
        )}
      </div>

      {error && (
        <p className="border-t border-meda-ink/8 bg-red-50 px-6 py-3 text-sm text-red-700">{error}</p>
      )}

      <div className="border-t border-meda-ink/8 p-4">
        {files.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            {files.map((file, i) => (
              <span
                key={`${file.name}-${i}`}
                className="inline-flex items-center gap-2 rounded-full bg-meda-surface px-3 py-1.5 text-xs text-meda-ink-secondary"
              >
                {file.name}
                <button
                  type="button"
                  onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                  className="text-meda-ink-muted hover:text-red-600"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="flex items-end gap-3">
          <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-2xl border border-meda-ink/12 text-meda-ink-muted transition hover:border-meda-primary hover:text-meda-green-deep">
            <input
              type="file"
              accept="image/*,application/pdf"
              multiple
              className="hidden"
              onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, 3))}
            />
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M12 16V4m0 0L8 8m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" strokeLinecap="round" />
            </svg>
          </label>

          <Textarea
            rows={1}
            className="min-h-11 resize-none"
            placeholder="Describe your question or paste a medicine name…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
          />

          <Button variant="ai" onClick={send} loading={busy} disabled={!input.trim() && files.length === 0}>
            Send
          </Button>
        </div>

        <p className="mt-3 text-[11px] leading-relaxed text-meda-ink-muted">{EMERGENCY_DISCLAIMER}</p>
      </div>
    </Card>
  );
}

function MessageBubble({ message }: { message: AiMessage }) {
  const isUser = message.role === 'USER';
  return (
    <div className={cn('flex', isUser ? 'justify-end' : 'justify-start')}>
      <div className={cn('max-w-[85%]', isUser ? 'items-end' : 'items-start')}>
        <div
          className={cn(
            'rounded-3xl px-5 py-4 text-sm leading-relaxed',
            isUser
              ? 'bg-gradient-to-br from-meda-lavender to-meda-powder text-meda-ink'
              : 'border border-meda-ink/8 bg-meda-surface text-meda-ink',
          )}
        >
          <p className="whitespace-pre-wrap">{message.content}</p>

          {message.attachments?.length > 0 && (
            <ul className="mt-3 space-y-1 border-t border-meda-ink/10 pt-3 text-xs opacity-80">
              {message.attachments.map((a) => (
                <li key={a.id}>📎 {a.fileName}</li>
              ))}
            </ul>
          )}
        </div>

        {!isUser && message.safety && (
          <div className="mt-2 space-y-2">
            {message.safety.urgency !== 'NONE' && (
              <Badge tone={message.safety.urgency === 'URGENT' ? 'danger' : 'warning'} dot>
                {message.safety.urgency === 'URGENT' ? 'Urgent — seek help now' : 'See a doctor soon'}
              </Badge>
            )}
            {message.safety.warnings?.map((warning) => (
              <p key={warning} className="rounded-2xl bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
                {warning}
              </p>
            ))}
            <p className="px-1 text-[11px] leading-relaxed text-meda-ink-muted">
              {message.safety.disclaimer}
            </p>
          </div>
        )}

        <p className={cn('mt-1.5 px-1 text-[11px] text-meda-ink-muted', isUser && 'text-right')}>
          {formatDateTime(message.createdAt)}
        </p>
      </div>
    </div>
  );
}
