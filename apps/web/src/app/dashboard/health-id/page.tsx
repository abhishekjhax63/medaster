'use client';

import { useCallback, useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Input,
  Select,
  Skeleton,
  cn,
} from '@medaster/design-system';
import {
  BLOOD_GROUPS,
  type BloodGroup,
  type EmergencyHealthId,
} from '@medaster/shared-types';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { PageHeader } from '@/components/dashboard/PageHeader';

function toList(value: string): string[] {
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

interface ContactRow {
  name: string;
  phone: string;
  relationship: string;
}

export default function HealthIdPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [healthId, setHealthId] = useState<EmergencyHealthId | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [origin, setOrigin] = useState('');

  const [bloodGroup, setBloodGroup] = useState<BloodGroup | ''>('');
  const [allergies, setAllergies] = useState('');
  const [conditions, setConditions] = useState('');
  const [medications, setMedications] = useState('');
  const [organDonor, setOrganDonor] = useState(false);
  const [isActive, setIsActive] = useState(false);
  const [accessPin, setAccessPin] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [contacts, setContacts] = useState<ContactRow[]>([]);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => setOrigin(window.location.origin), []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getMyHealthId();
      if (res) {
        const h = res.healthId;
        setHealthId(h);
        setDisplayName(res.displayName);
        setBloodGroup(h.bloodGroup ?? '');
        setAllergies(h.allergies.join(', '));
        setConditions(h.conditions.join(', '));
        setMedications(h.medications.join(', '));
        setOrganDonor(h.organDonor);
        setIsActive(h.isActive);
        setExpiresAt(h.expiresAt ? h.expiresAt.slice(0, 16) : '');
        setContacts(
          h.contacts.map((c) => ({
            name: c.name,
            phone: c.phone,
            relationship: c.relationship ?? '',
          })),
        );
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    setSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      const record = await api.upsertMyHealthId({
        ...(bloodGroup ? { bloodGroup } : {}),
        allergies: toList(allergies),
        conditions: toList(conditions),
        medications: toList(medications),
        organDonor,
        isActive,
        ...(accessPin.trim() ? { accessPin: accessPin.trim() } : {}),
        ...(expiresAt ? { expiresAt: new Date(expiresAt).toISOString() } : {}),
        contacts: contacts
          .filter((c) => c.name.trim() && c.phone.trim())
          .map((c) => ({
            name: c.name.trim(),
            phone: c.phone.trim(),
            ...(c.relationship.trim() ? { relationship: c.relationship.trim() } : {}),
          })),
      });
      setHealthId(record);
      setAccessPin('');
      setSaved(true);
    } catch (err) {
      setSaveError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const publicUrl = healthId ? `${origin}/health-id/${healthId.publicToken}` : '';

  return (
    <>
      <PageHeader
        title="Emergency Health ID"
        description="A scannable medical summary for emergencies — blood group, allergies, conditions and emergency contacts. Anyone with the QR or link and PIN can read exactly what you choose to include."
      />

      {loading ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      ) : error ? (
        <ErrorState title="Could not load your Health ID" description={error} onRetry={() => void load()} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Editor */}
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-meda-ink">
                {healthId ? 'Update your Health ID' : 'Create your Health ID'}
              </h2>
              {healthId && (
                <Badge tone={healthId.isActive ? 'success' : 'neutral'}>
                  {healthId.isActive ? 'Active' : 'Inactive'}
                </Badge>
              )}
            </div>

            <div className="mt-5 space-y-4">
              <Select
                label="Blood group"
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value as BloodGroup | '')}
              >
                <option value="">Not specified</option>
                {BLOOD_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </Select>

              <Input
                label="Allergies"
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                placeholder="Comma separated, e.g. Penicillin, Peanuts"
              />
              <Input
                label="Chronic conditions"
                value={conditions}
                onChange={(e) => setConditions(e.target.value)}
                placeholder="Comma separated, e.g. Asthma, Diabetes"
              />
              <Input
                label="Current medications"
                value={medications}
                onChange={(e) => setMedications(e.target.value)}
                placeholder="Comma separated"
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex items-center gap-3 rounded-2xl border border-meda-ink/10 p-3">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-meda-primary"
                    checked={organDonor}
                    onChange={(e) => setOrganDonor(e.target.checked)}
                  />
                  <span className="text-sm text-meda-ink-secondary">Organ donor</span>
                </label>
                <label className="flex items-center gap-3 rounded-2xl border border-meda-ink/10 p-3">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-meda-primary"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                  />
                  <span className="text-sm text-meda-ink-secondary">Active (scannable)</span>
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Access PIN (optional)"
                  value={accessPin}
                  onChange={(e) => setAccessPin(e.target.value)}
                  inputMode="numeric"
                  placeholder={healthId?.pinRequired ? 'Leave blank to keep current' : '4–8 digits'}
                />
                <Input
                  label="Expires (optional)"
                  type="datetime-local"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-sm font-medium text-meda-ink">Emergency contacts</span>
                  <button
                    type="button"
                    disabled={contacts.length >= 5}
                    onClick={() => setContacts((c) => [...c, { name: '', phone: '', relationship: '' }])}
                    className="text-xs font-semibold text-meda-green-deep disabled:opacity-40"
                  >
                    + Add contact
                  </button>
                </div>
                <div className="space-y-2">
                  {contacts.map((c, i) => (
                    <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                      <input
                        className="rounded-xl border border-meda-ink/12 px-3 py-2 text-sm"
                        placeholder="Name"
                        value={c.name}
                        onChange={(e) =>
                          setContacts((rows) =>
                            rows.map((r, idx) => (idx === i ? { ...r, name: e.target.value } : r)),
                          )
                        }
                      />
                      <input
                        className="rounded-xl border border-meda-ink/12 px-3 py-2 text-sm"
                        placeholder="Phone"
                        value={c.phone}
                        onChange={(e) =>
                          setContacts((rows) =>
                            rows.map((r, idx) => (idx === i ? { ...r, phone: e.target.value } : r)),
                          )
                        }
                      />
                      <button
                        type="button"
                        aria-label="Remove contact"
                        onClick={() => setContacts((rows) => rows.filter((_, idx) => idx !== i))}
                        className="rounded-xl px-3 text-meda-ink-muted hover:bg-meda-ink/5"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  {contacts.length === 0 && (
                    <p className="text-xs text-meda-ink-muted">No contacts yet. Add up to five.</p>
                  )}
                </div>
              </div>

              {saveError && <p className="text-xs text-red-600">{saveError}</p>}
              {saved && (
                <p className="rounded-2xl bg-meda-green-soft px-3 py-2 text-xs text-meda-green-deep">
                  Emergency Health ID saved.
                </p>
              )}

              <Button fullWidth loading={saving} onClick={save}>
                {healthId ? 'Save changes' : 'Create Health ID'}
              </Button>
            </div>
          </Card>

          {/* Preview + QR */}
          <Card className="h-fit">
            <h2 className="font-display text-lg font-semibold text-meda-ink">Your QR & preview</h2>

            {!healthId ? (
              <p className="mt-4 text-sm text-meda-ink-muted">
                Save your Health ID to generate a scannable QR code.
              </p>
            ) : (
              <div className="mt-5 space-y-5">
                <div className="flex flex-col items-center gap-3 rounded-2xl border border-meda-ink/10 bg-white p-5">
                  {origin ? (
                    <QRCodeSVG value={publicUrl} size={168} level="M" marginSize={2} />
                  ) : (
                    <Skeleton className="h-[168px] w-[168px]" />
                  )}
                  <p className="text-center text-xs text-meda-ink-muted">
                    {healthId.pinRequired
                      ? 'Scanning requires your PIN'
                      : healthId.isActive
                        ? 'Scan to view the emergency summary'
                        : 'This ID is inactive — activate it to make the QR work'}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-meda-ink-muted">
                    Share link
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <code className="min-w-0 flex-1 truncate rounded-xl bg-meda-surface px-3 py-2 text-xs text-meda-ink-secondary">
                      {publicUrl}
                    </code>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void navigator.clipboard?.writeText(publicUrl)}
                    >
                      Copy
                    </Button>
                  </div>
                </div>

                <div className="rounded-2xl bg-meda-surface p-4 text-sm">
                  <p className="font-semibold text-meda-ink">{displayName ?? 'You'}</p>
                  <dl className="mt-2 space-y-1 text-meda-ink-secondary">
                    <div className="flex justify-between gap-4">
                      <dt>Blood group</dt>
                      <dd className="font-medium text-meda-ink">{healthId.bloodGroup ?? '—'}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt>Allergies</dt>
                      <dd className="text-right font-medium text-meda-ink">
                        {healthId.allergies.length ? healthId.allergies.join(', ') : '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt>Conditions</dt>
                      <dd className="text-right font-medium text-meda-ink">
                        {healthId.conditions.length ? healthId.conditions.join(', ') : '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt>Organ donor</dt>
                      <dd className="font-medium text-meda-ink">{healthId.organDonor ? 'Yes' : 'No'}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt>Contacts</dt>
                      <dd className="font-medium text-meda-ink">{healthId.contacts.length}</dd>
                    </div>
                  </dl>
                  <p className={cn('mt-3 text-xs text-meda-ink-muted')}>
                    Last updated {formatDateTime(healthId.updatedAt)}
                  </p>
                </div>

                <p className="rounded-2xl border border-meda-ink/10 px-3 py-2 text-xs leading-relaxed text-meda-ink-muted">
                  This is a self-declared summary, not a clinical record. Anyone with the link
                  {healthId.pinRequired ? ' and PIN' : ''} can read it — never include information you
                  would not share in an emergency.
                </p>
              </div>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
