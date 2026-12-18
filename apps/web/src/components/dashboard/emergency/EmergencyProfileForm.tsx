'use client';

import { useEffect, useMemo, useState } from 'react';
import { Button, Card, Input, Select, Textarea } from '@medaster/design-system';
import { saveEmergencyProfileSchema } from '@medaster/validation';
import { ALERT_LANGUAGES, MAX_EMERGENCY_CONTACTS, type EmergencyProfile } from '@medaster/shared-types';
import { api, errorMessage } from '@/lib/api';
import { useGeolocation } from '@/lib/geo';
import { SIREN_OPTIONS } from '@/lib/siren';

interface ContactDraft {
  id?: string;
  name: string;
  phone: string;
  relationship: string;
  priority: number;
}

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  hi: 'हिन्दी (Hindi)',
  mr: 'मराठी (Marathi)',
  ta: 'தமிழ் (Tamil)',
  te: 'తెలుగు (Telugu)',
  bn: 'বাংলা (Bengali)',
  kn: 'ಕನ್ನಡ (Kannada)',
};

const EMPTY_CONTACT = (priority: number): ContactDraft => ({
  name: '',
  phone: '',
  relationship: '',
  priority,
});

export function EmergencyProfileForm({
  profile,
  onSaved,
}: {
  profile: EmergencyProfile | null;
  onSaved: (p: EmergencyProfile) => void;
}) {
  const geo = useGeolocation();
  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [mobileNumber, setMobileNumber] = useState(profile?.mobileNumber ?? '');
  const [alertLanguage, setAlertLanguage] = useState(profile?.alertLanguage ?? 'en');
  const [alertMessage, setAlertMessage] = useState(
    profile?.alertMessage ??
      'MEDASTER alert: I need immediate help. Please reach me at the shared location as soon as possible.',
  );
  const [sirenId, setSirenId] = useState(profile?.sirenId ?? 'classic');
  const [sensitivity, setSensitivity] = useState(profile?.sensitivity ?? 'MEDIUM');
  const [testModeEnabled, setTestModeEnabled] = useState(profile?.testModeEnabled ?? false);
  const [locationGranted, setLocationGranted] = useState(profile?.locationPermissionGranted ?? false);
  const [contacts, setContacts] = useState<ContactDraft[]>(
    profile?.contacts?.length
      ? profile.contacts
          .slice()
          .sort((a, b) => a.priority - b.priority)
          .map((c) => ({
            id: c.id,
            name: c.name,
            phone: c.phone,
            relationship: c.relationship ?? '',
            priority: c.priority,
          }))
      : [EMPTY_CONTACT(1)],
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [granting, setGranting] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setMobileNumber(profile.mobileNumber);
      setAlertLanguage(profile.alertLanguage);
      setAlertMessage(profile.alertMessage);
      setSirenId(profile.sirenId);
      setSensitivity(profile.sensitivity);
      setTestModeEnabled(profile.testModeEnabled);
      setLocationGranted(profile.locationPermissionGranted);
    }
  }, [profile]);

  // The browser is the source of truth for whether location can actually be read.
  useEffect(() => {
    if (geo.coords) setLocationGranted(true);
  }, [geo.coords]);

  async function grantLocation() {
    setGranting(true);
    const point = await geo.request();
    setGranting(false);
    if (point) setLocationGranted(true);
  }

  function updateContact(index: number, patch: Partial<ContactDraft>) {
    setContacts((prev) => prev.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  }

  function addContact() {
    if (contacts.length >= MAX_EMERGENCY_CONTACTS) return;
    setContacts((prev) => [...prev, EMPTY_CONTACT(prev.length + 1)]);
  }

  function removeContact(index: number) {
    setContacts((prev) =>
      prev.filter((_, i) => i !== index).map((c, i) => ({ ...c, priority: i + 1 })),
    );
  }

  const canSubmit = useMemo(
    () => contacts.length >= 1 && locationGranted && fullName.trim().length >= 2,
    [contacts.length, locationGranted, fullName],
  );

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const payload = {
      fullName: fullName.trim(),
      mobileNumber: mobileNumber.trim(),
      alertLanguage,
      alertMessage: alertMessage.trim(),
      sirenId,
      sensitivity,
      locationPermissionGranted: locationGranted,
      testModeEnabled,
      contacts: contacts.map((c, i) => ({
        ...(c.id ? { id: c.id } : {}),
        name: c.name.trim(),
        phone: c.phone.trim(),
        relationship: c.relationship.trim() || undefined,
        priority: i + 1,
      })),
    };

    const parsed = saveEmergencyProfileSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the form');
      return;
    }

    setBusy(true);
    try {
      const saved = await api.saveEmergencyProfile(parsed.data as never);
      onSaved(saved);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <Card>
        <h2 className="font-display text-lg font-semibold text-meda-ink">Your details</h2>
        <p className="mt-1 text-sm text-meda-ink-muted">
          These details are included in the alert message; SMS delivery depends on a configured provider.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Input
            label="Full name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Aarav Sharma"
            requiredMark
          />
          <Input
            label="Your mobile number"
            value={mobileNumber}
            onChange={(e) => setMobileNumber(e.target.value)}
            placeholder="+919876543210"
            hint="Shown to your contacts so they can call you back."
            requiredMark
          />
          <Select
            label="Alert language"
            value={alertLanguage}
            onChange={(e) => setAlertLanguage(e.target.value as typeof alertLanguage)}
          >
            {ALERT_LANGUAGES.map((code) => (
              <option key={code} value={code}>
                {LANGUAGE_LABELS[code] ?? code}
              </option>
            ))}
          </Select>
          <Select
            label="Shake sensitivity"
            value={sensitivity}
            onChange={(e) => setSensitivity(e.target.value as typeof sensitivity)}
            hint="Applies to the mobile shake detector."
          >
            <option value="LOW">Low — fewer accidental triggers</option>
            <option value="MEDIUM">Medium — balanced (recommended)</option>
            <option value="HIGH">High — most sensitive</option>
          </Select>
        </div>

        <div className="mt-4">
          <Textarea
            label="Alert message"
            rows={3}
            value={alertMessage}
            onChange={(e) => setAlertMessage(e.target.value)}
            hint="Keep it short and clear. Your location and a map link are added automatically."
            requiredMark
          />
        </div>
      </Card>

      <Card>
        <h2 className="font-display text-lg font-semibold text-meda-ink">Location access</h2>
        <p className="mt-1 text-sm text-meda-ink-muted">
          Emergency SOS cannot be enabled without location access — an alert without a location is
          of little use.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          {locationGranted ? (
            <span className="inline-flex items-center gap-2 rounded-2xl bg-meda-green-soft px-4 py-3 text-sm font-medium text-meda-green-deep">
              <span className="h-2 w-2 rounded-full bg-meda-primary" />
              Location access granted
            </span>
          ) : (
            <Button type="button" variant="secondary" loading={granting} onClick={grantLocation}>
              Grant location access
            </Button>
          )}
          {geo.coords && (
            <span className="text-xs text-meda-ink-muted">
              {geo.coords.lat.toFixed(4)}, {geo.coords.lng.toFixed(4)}
              {geo.accuracyMeters ? ` · ±${Math.round(geo.accuracyMeters)} m` : ''}
            </span>
          )}
        </div>
        {geo.error && <p className="mt-3 text-sm text-red-600">{geo.error}</p>}
      </Card>

      <Card>
        <h2 className="font-display text-lg font-semibold text-meda-ink">Siren</h2>
        <p className="mt-1 text-sm text-meda-ink-muted">
          A loud siren plays during the countdown to draw attention to you.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {SIREN_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setSirenId(option.id)}
              className={`rounded-2xl border px-4 py-3 text-left text-sm font-medium transition ${
                sirenId === option.id
                  ? 'border-meda-primary/40 bg-meda-green-soft text-meda-green-deep'
                  : 'border-meda-ink/10 text-meda-ink-secondary hover:border-meda-primary/40'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-meda-ink">Emergency contacts</h2>
            <p className="mt-1 text-sm text-meda-ink-muted">
              Up to {MAX_EMERGENCY_CONTACTS} people, ranked by priority. The first is alerted first.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addContact}
            disabled={contacts.length >= MAX_EMERGENCY_CONTACTS}
          >
            Add contact
          </Button>
        </div>

        <div className="mt-5 space-y-4">
          {contacts.map((contact, index) => (
            <div key={index} className="rounded-2xl border border-meda-ink/10 p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-meda-ink-muted">
                  Priority {index + 1}
                </span>
                {contacts.length > 1 && (
                  <Button
                    type="button"
                    plain
                    variant="danger"
                    size="sm"
                    onClick={() => removeContact(index)}
                  >
                    Remove
                  </Button>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  label="Name"
                  value={contact.name}
                  onChange={(e) => updateContact(index, { name: e.target.value })}
                  placeholder="Meera Sharma"
                />
                <Input
                  label="Phone"
                  value={contact.phone}
                  onChange={(e) => updateContact(index, { phone: e.target.value })}
                  placeholder="+919812345678"
                />
                <Input
                  label="Relationship"
                  value={contact.relationship}
                  onChange={(e) => updateContact(index, { relationship: e.target.value })}
                  placeholder="Sister"
                />
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 rounded border-meda-ink/30 text-meda-primary focus:ring-meda-primary"
            checked={testModeEnabled}
            onChange={(e) => setTestModeEnabled(e.target.checked)}
          />
          <span>
            <span className="text-sm font-semibold text-meda-ink">Test mode</span>
            <span className="mt-1 block text-sm text-meda-ink-muted">
              When on, triggering SOS only runs a dry run and never contacts your emergency
              contacts. Useful while you are still setting things up.
            </span>
          </span>
        </label>
      </Card>

      {error && (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" loading={busy} disabled={!canSubmit}>
          {profile ? 'Save changes' : 'Save and enable SOS'}
        </Button>
        {!canSubmit && (
          <span className="text-xs text-meda-ink-muted">
            {!locationGranted
              ? 'Grant location access to continue.'
              : 'Add at least one contact with a name and phone number.'}
          </span>
        )}
      </div>
    </form>
  );
}
