'use client';

import { useEffect, useState } from 'react';
import { Badge, Button, Card, Skeleton } from '@medaster/design-system';
import type { AiConversation } from '@medaster/shared-types';
import { cn } from '@medaster/design-system';
import { api } from '@/lib/api';
import { useAsync } from '@/lib/useAsync';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { ChatPanel } from '@/components/dashboard/ai/ChatPanel';
import { MedicinePanel, PrescriptionPanel } from '@/components/dashboard/ai/ToolsPanel';
import { timeAgo } from '@/lib/format';

type Tab = 'chat' | 'prescription' | 'medicine';

export default function AiPage() {
  const conversations = useAsync(() => api.listConversations(), []);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('chat');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (conversations.data && conversations.data.length > 0 && !activeId) {
      setActiveId(conversations.data[0]?.id ?? null);
    }
  }, [conversations.data, activeId]);

  const active = (conversations.data ?? []).find((c) => c.id === activeId) ?? null;

  async function newConversation() {
    setCreating(true);
    try {
      const created = await api.createConversation({ title: 'New conversation' });
      await conversations.reload();
      setActiveId(created.id);
      setTab('chat');
    } catch {
      // A conversation is also created implicitly when sending the first message.
      setActiveId(null);
      setTab('chat');
    } finally {
      setCreating(false);
    }
  }

  return (
    <>
      <PageHeader
        title="MEDASTER AI"
        description="Ask health questions, understand a prescription or look up a medicine. MEDASTER AI informs — it never diagnoses or prescribes."
        actions={
          <div className="flex items-center gap-2">
            <Badge tone="success" dot>
              Safety-first
            </Badge>
            <Button size="sm" onClick={newConversation} loading={creating}>
              New conversation
            </Button>
          </div>
        }
      />

      <div className="mb-7 flex gap-1 rounded-full bg-meda-surface p-1 shadow-sm sm:inline-flex">
        {(
          [
            ['chat', 'Chat'],
            ['prescription', 'Prescription'],
            ['medicine', 'Medicine'],
          ] as [Tab, string][]
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={`flex-1 rounded-full px-5 py-2 text-sm font-semibold transition sm:flex-none ${
              tab === value ? 'bg-white text-meda-ink shadow-soft' : 'text-meda-ink-muted hover:text-meda-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'chat' && (
        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
          <Card padded={false} className="h-fit overflow-hidden lg:sticky lg:top-24">
            <div className="border-b border-meda-ink/8 px-5 py-4">
              <h2 className="font-display text-sm font-semibold text-meda-ink">Conversations</h2>
            </div>
            <div className="max-h-[560px] overflow-y-auto p-2">
              {conversations.loading ? (
                <div className="space-y-2 p-2">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-14" />
                  ))}
                </div>
              ) : (conversations.data ?? []).length === 0 ? (
                <p className="p-4 text-sm text-meda-ink-muted">
                  No conversations yet. Start one by sending a message.
                </p>
              ) : (
                (conversations.data ?? []).map((conversation: AiConversation) => (
                  <button
                    key={conversation.id}
                    type="button"
                    onClick={() => setActiveId(conversation.id)}
                    className={cn(
                      'w-full rounded-2xl px-4 py-3 text-left transition',
                      activeId === conversation.id
                        ? 'bg-meda-green-soft'
                        : 'hover:bg-meda-ink/5',
                    )}
                  >
                    <p
                      className={cn(
                        'truncate text-sm font-medium',
                        activeId === conversation.id ? 'text-meda-green-deep' : 'text-meda-ink',
                      )}
                    >
                      {conversation.title}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-meda-ink-muted">
                      {conversation.lastMessagePreview ?? timeAgo(conversation.updatedAt)}
                    </p>
                  </button>
                ))
              )}
            </div>
          </Card>

          <ChatPanel
            conversation={active}
            onConversation={(created) => {
              setActiveId(created.id);
              void conversations.reload();
            }}
          />
        </div>
      )}

      {tab === 'prescription' && <PrescriptionPanel />}
      {tab === 'medicine' && <MedicinePanel />}
    </>
  );
}
