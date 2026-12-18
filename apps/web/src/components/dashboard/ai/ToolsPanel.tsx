'use client';

import { useState } from 'react';
import { Badge, Button, buttonClasses, Card, Input } from '@medaster/design-system';
import type { MedicineInfo, PrescriptionExtraction } from '@medaster/shared-types';
import { api, errorMessage } from '@/lib/api';

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      resolve(result.includes(',') ? result.split(',')[1] ?? '' : result);
    };
    reader.onerror = () => reject(new Error('Could not read the file'));
    reader.readAsDataURL(file);
  });
}

export function PrescriptionPanel() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<PrescriptionExtraction | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (!file) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await api.explainPrescription({
        fileName: file.name,
        mimeType: file.type || 'image/jpeg',
        dataBase64: await fileToBase64(file),
      });
      setResult(res);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="font-display text-lg font-semibold text-meda-ink">Explain a prescription</h2>
        <p className="mt-1 text-sm text-meda-ink-muted">
          Upload a photo or PDF of a prescription. MEDASTER AI reads it and explains each medicine in plain
          language. Anything it is unsure about is flagged rather than guessed.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <label className={buttonClasses({ variant: 'outline', size: 'md', className: 'cursor-pointer' })}>
            <input
              type="file"
              accept="image/*,application/pdf"
              className="hidden"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setResult(null);
              }}
            />
            {file ? file.name : 'Choose a file'}
          </label>
          <Button onClick={run} loading={busy} disabled={!file}>
            Explain prescription
          </Button>
        </div>

        {error && (
          <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>
        )}
      </Card>

      {result && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-lg font-semibold text-meda-ink">Extracted medicines</h3>
            <div className="flex items-center gap-2">
              {result.isDemo && <Badge tone="accent">DEMO</Badge>}
              {result.confidence !== null && (
                <Badge tone={result.confidence > 0.75 ? 'success' : 'warning'}>
                  {Math.round(result.confidence * 100)}% confidence
                </Badge>
              )}
              <Badge tone="neutral">{result.ocrProvider}</Badge>
            </div>
          </div>

          {result.notice && (
            <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">{result.notice}</p>
          )}

          {result.medicines.length === 0 ? (
            <p className="mt-4 text-sm text-meda-ink-muted">
              No medicines could be read from this document.
            </p>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-meda-ink/10 text-xs uppercase tracking-wide text-meda-ink-muted">
                    <th className="pb-2 pr-4 font-semibold">Medicine</th>
                    <th className="pb-2 pr-4 font-semibold">Strength</th>
                    <th className="pb-2 pr-4 font-semibold">Frequency</th>
                    <th className="pb-2 pr-4 font-semibold">Duration</th>
                    <th className="pb-2 font-semibold">Instructions</th>
                  </tr>
                </thead>
                <tbody>
                  {result.medicines.map((row, i) => (
                    <tr
                      key={i}
                      className={row.uncertain ? 'border-b border-meda-ink/8 bg-amber-50/60' : 'border-b border-meda-ink/8'}
                    >
                      <td className="py-3 pr-4 font-semibold text-meda-ink">
                        <span className="flex items-center gap-2">
                          {row.medicineName ?? '—'}
                          {row.uncertain && <Badge tone="warning">check</Badge>}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-meda-ink-secondary">{row.strength ?? '—'}</td>
                      <td className="py-3 pr-4 text-meda-ink-secondary">{row.frequency ?? '—'}</td>
                      <td className="py-3 pr-4 text-meda-ink-secondary">{row.duration ?? '—'}</td>
                      <td className="py-3 text-meda-ink-secondary">{row.instructions ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {result.doctorInstructions && (
            <div className="mt-5 rounded-2xl bg-meda-surface p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-meda-ink-muted">
                Doctor&apos;s instructions
              </p>
              <p className="mt-2 text-sm text-meda-ink-secondary">{result.doctorInstructions}</p>
            </div>
          )}

          <p className="mt-5 rounded-2xl bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800">
            This is a reading aid, not medical advice. Always confirm any medicine, dose or timing with
            your doctor or pharmacist before acting on it.
          </p>
        </Card>
      )}
    </div>
  );
}

export function MedicinePanel() {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<MedicineInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(e?: React.FormEvent) {
    e?.preventDefault();
    if (query.trim().length === 0) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await api.explainMedicine({ query: query.trim() }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="font-display text-lg font-semibold text-meda-ink">Explain a medicine</h2>
        <p className="mt-1 text-sm text-meda-ink-muted">
          Enter a medicine name to see what it is generally used for, common side effects and
          precautions.
        </p>
        <form onSubmit={run} className="mt-5 flex flex-wrap items-end gap-3">
          <div className="min-w-[260px] flex-1">
            <Input
              label="Medicine name"
              placeholder="e.g. Paracetamol 500mg"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <Button type="submit" loading={busy}>
            Explain
          </Button>
        </form>
        {error && (
          <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>
        )}
      </Card>

      {result && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-semibold text-meda-ink">{result.query}</h3>
              {result.genericName && (
                <p className="mt-1 text-sm text-meda-ink-muted">Generic: {result.genericName}</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {result.uncertain && <Badge tone="warning">limited data</Badge>}
              <Badge tone={result.confidence > 0.7 ? 'success' : 'warning'}>
                {Math.round(result.confidence * 100)}% confidence
              </Badge>
              <Badge tone="neutral">{result.source}</Badge>
            </div>
          </div>

          {result.brandNames.length > 0 && (
            <div className="mt-5">
              <p className="text-xs font-bold uppercase tracking-wide text-meda-ink-muted">Common brands</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {result.brandNames.map((brand) => (
                  <Badge key={brand} tone="neutral">
                    {brand}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <DetailList title="What it is used for" items={result.commonUse ? [result.commonUse] : []} />
            <DetailList title="Common side effects" items={result.commonSideEffects} />
            <DetailList title="Precautions" items={result.precautions} />
            <DetailList title="Interactions to note" items={result.interactions} />
          </div>

          {result.storage && (
            <p className="mt-5 rounded-2xl bg-meda-surface px-4 py-3 text-sm text-meda-ink-secondary">
              <span className="font-semibold text-meda-ink">Storage: </span>
              {result.storage}
            </p>
          )}

          <p className="mt-5 rounded-2xl bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800">
            General information only. Do not start, stop or change a medicine based on this — speak to
            your doctor or pharmacist.
          </p>
        </Card>
      )}
    </div>
  );
}

function DetailList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-wide text-meda-ink-muted">{title}</p>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-meda-ink-muted">Not available.</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {items.map((item) => (
            <li key={item} className="flex gap-2 text-sm leading-relaxed text-meda-ink-secondary">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-meda-primary" />
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
