'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Select,
  Skeleton,
  StatTile,
  cn,
} from '@medaster/design-system';
import {
  MEDICAL_DOCUMENT_KINDS,
  type MedicalDocument,
  type MedicalDocumentKind,
} from '@medaster/shared-types';
import { api, errorMessage, getStoredToken } from '@/lib/api';
import { formatDateTime, timeAgo } from '@/lib/format';
import { PageHeader } from '@/components/dashboard/PageHeader';

const KIND_LABELS: Record<MedicalDocumentKind, string> = {
  PRESCRIPTION: 'Prescription',
  MEDICINE: 'Medicine',
  LAB_REPORT: 'Lab report',
  OTHER: 'Other',
};

const KIND_TONE: Record<MedicalDocumentKind, 'accent' | 'warning' | 'info' | 'neutral'> = {
  PRESCRIPTION: 'warning',
  MEDICINE: 'accent',
  LAB_REPORT: 'info',
  OTHER: 'neutral',
};

const MAX_BYTES = 10 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Could not read the selected file.'));
        return;
      }
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export default function LockerPage() {
  const [documents, setDocuments] = useState<MedicalDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [kindFilter, setKindFilter] = useState<MedicalDocumentKind | ''>('');
  const [search, setSearch] = useState('');

  const [uploadKind, setUploadKind] = useState<MedicalDocumentKind>('PRESCRIPTION');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listDocuments({
        ...(kindFilter ? { kind: kindFilter } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      setDocuments(res);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [kindFilter, search]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kindFilter]);

  const counts = useMemo(() => {
    const byKind = new Map<string, number>();
    for (const doc of documents) byKind.set(doc.kind, (byKind.get(doc.kind) ?? 0) + 1);
    return byKind;
  }, [documents]);

  async function upload() {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setUploadError('File exceeds the 10 MB limit.');
      return;
    }
    setUploading(true);
    setUploadError(null);
    try {
      const dataBase64 = await readFileAsBase64(file);
      await api.uploadDocument({
        kind: uploadKind,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        dataBase64,
      });
      setFile(null);
      setNotice('Document added to your locker.');
      await load();
    } catch (err) {
      setUploadError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  async function openDocument(doc: MedicalDocument) {
    try {
      const token = getStoredToken();
      const res = await fetch(doc.url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Could not open this document.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function remove(doc: MedicalDocument) {
    try {
      await api.deleteDocument(doc.id);
      setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeader
        title="Digital Health Locker"
        description="A private, encrypted-at-rest home for your prescriptions, lab reports and medical records. Files are linked only to your account and are never publicly addressable."
      />

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit lg:sticky lg:top-24">
          <h2 className="font-display text-lg font-semibold text-meda-ink">Add a document</h2>
          <p className="mt-1 text-sm text-meda-ink-muted">
            Upload a photo or PDF (max 10 MB). It stays private to you.
          </p>

          <div className="mt-5 space-y-4">
            <Select
              label="Category"
              value={uploadKind}
              onChange={(e) => setUploadKind(e.target.value as MedicalDocumentKind)}
            >
              {MEDICAL_DOCUMENT_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {KIND_LABELS[kind]}
                </option>
              ))}
            </Select>

            <div>
              <span className="mb-1.5 block text-sm font-medium text-meda-ink">File</span>
              <label
                className={cn(
                  'flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-dashed border-meda-ink/20 px-4 py-3 text-sm transition hover:border-meda-primary/60',
                  file ? 'text-meda-ink' : 'text-meda-ink-muted',
                )}
              >
                <span className="truncate">{file ? file.name : 'Choose a file'}</span>
                <span className="text-xs font-semibold text-meda-green-deep">Browse</span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </label>
              {file && (
                <p className="mt-1 text-xs text-meda-ink-muted">{formatBytes(file.size)}</p>
              )}
            </div>

            {uploadError && <p className="text-xs text-red-600">{uploadError}</p>}

            <Button fullWidth loading={uploading} disabled={!file} onClick={upload}>
              Upload to locker
            </Button>
          </div>

          {notice && (
            <p className="mt-4 rounded-2xl bg-meda-green-soft px-3 py-2 text-xs text-meda-green-deep">
              {notice}
            </p>
          )}
        </Card>

        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <StatTile label="Documents" value={documents.length} />
            <StatTile label="Prescriptions" value={counts.get('PRESCRIPTION') ?? 0} />
            <StatTile label="Lab reports" value={counts.get('LAB_REPORT') ?? 0} />
          </div>

          <Card>
            <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
              <Input
                label="Search by file name"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void load();
                }}
                placeholder="e.g. blood test"
              />
              <Select
                label="Category"
                value={kindFilter}
                onChange={(e) => setKindFilter(e.target.value as MedicalDocumentKind | '')}
              >
                <option value="">All categories</option>
                {MEDICAL_DOCUMENT_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {KIND_LABELS[kind]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="mt-3">
              <Button variant="outline" onClick={() => void load()}>
                Apply filters
              </Button>
            </div>
          </Card>

          {loading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-20" />
              ))}
            </div>
          ) : error ? (
            <ErrorState title="Could not load your locker" description={error} onRetry={() => void load()} />
          ) : documents.length === 0 ? (
            <Card>
              <EmptyState
                title="Your locker is empty"
                description="Upload a prescription or lab report to keep it safe, private and always with you."
              />
            </Card>
          ) : (
            <ul className="space-y-3">
              {documents.map((doc) => (
                <li key={doc.id}>
                  <Card interactive={false}>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-base font-semibold text-meda-ink">{doc.fileName}</p>
                          <Badge tone={KIND_TONE[doc.kind]}>{KIND_LABELS[doc.kind]}</Badge>
                        </div>
                        <p className="mt-1 text-xs text-meda-ink-muted">
                          {formatBytes(doc.sizeBytes)} · uploaded {timeAgo(doc.createdAt)} ·{' '}
                          {formatDateTime(doc.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => void openDocument(doc)}>
                          View
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => void remove(doc)}>
                          Remove
                        </Button>
                      </div>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
