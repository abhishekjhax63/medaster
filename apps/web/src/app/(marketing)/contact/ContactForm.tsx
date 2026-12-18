'use client';

import { useState } from 'react';
import { Button, Card, Input, Select, Textarea } from '@medaster/design-system';

const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? '';

const TOPICS = ['Emergency SOS', 'BloodBank', 'MEDASTER AI', 'Hospital bed availability', 'Partnership', 'Something else'];

export function ContactForm() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    topic: TOPICS[0],
    message: '',
  });

  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = encodeURIComponent(`[MEDASTER] ${form.topic} — ${form.name}`);
    const body = encodeURIComponent(`${form.message}\n\n—\nFrom: ${form.name} <${form.email}>`);
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
  };

  const disabled = !CONTACT_EMAIL || !form.name || !form.email || form.message.length < 10;

  return (
    <Card className="p-6 sm:p-8">
      <form className="grid gap-5" onSubmit={onSubmit}>
        <div className="grid gap-5 sm:grid-cols-2">
          <Input
            label="Your name"
            value={form.name}
            onChange={(e) => set('name')(e.target.value)}
            placeholder="Full name"
            required
          />
          <Input
            label="Email address"
            type="email"
            value={form.email}
            onChange={(e) => set('email')(e.target.value)}
            placeholder="you@example.com"
            required
          />
        </div>

        <Select label="What is this about?" value={form.topic} onChange={(e) => set('topic')(e.target.value)}>
          {TOPICS.map((topic) => (
            <option key={topic} value={topic}>
              {topic}
            </option>
          ))}
        </Select>

        <Textarea
          label="Message"
          hint="Please do not include sensitive medical details. For an emergency, call your local emergency number."
          rows={5}
          value={form.message}
          onChange={(e) => set('message')(e.target.value)}
          placeholder="Tell us how we can help."
          required
        />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-meda-ink-muted">
            {CONTACT_EMAIL
              ? 'Submitting opens your email client with the message pre-filled.'
              : 'A contact address has not been configured for this deployment yet.'}
          </p>
          <Button type="submit" disabled={disabled} className="sm:w-auto">
            Send message
          </Button>
        </div>
      </form>
    </Card>
  );
}
