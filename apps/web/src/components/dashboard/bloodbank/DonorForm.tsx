'use client';

import { useState } from 'react';
import { Button, Card, Input, Select } from '@medaster/design-system';
import { BLOOD_GROUPS, type BloodDonor, type BloodGroup } from '@medaster/shared-types';
import { registerDonorSchema } from '@medaster/validation';
import { api, errorMessage } from '@/lib/api';
import { useGeolocation } from '@/lib/geo';

export function DonorForm({ onRegistered }: { onRegistered?: (donor: BloodDonor) => void }) {
  const geo = useGeolocation();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [city, setCity] = useState('');
  const [consentGiven, setConsent] = useState(false);
  const [lastDonationDate, setLastDonation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    const coords = geo.coords ?? (await geo.request());

    const payload = {
      name: name.trim(),
      phone: phone.trim(),
      bloodGroup,
      city: city.trim() || undefined,
      consentGiven,
      ...(coords ? { location: coords } : {}),
      ...(lastDonationDate ? { lastDonationDate: new Date(lastDonationDate).toISOString() } : {}),
    };

    const parsed = registerDonorSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the form');
      return;
    }

    setBusy(true);
    try {
      const donor = await api.registerDonor(parsed.data as never);
      setSuccess(true);
      onRegistered?.(donor);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <h3 className="font-display text-lg font-semibold text-meda-ink">Register as a blood donor</h3>
      <p className="mt-1 text-sm text-meda-ink-muted">
        You will only be contacted when a matching request is raised near you. You can withdraw at any
        time.
      </p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Full name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            requiredMark
          />
          <Input
            label="Phone number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+919876543210"
            requiredMark
          />
          <Select
            label="Blood group"
            value={bloodGroup}
            onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
          >
            {BLOOD_GROUPS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </Select>
          <Input
            label="City (optional)"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Mumbai"
          />
          <Input
            label="Last donation (optional)"
            type="date"
            value={lastDonationDate}
            onChange={(e) => setLastDonation(e.target.value)}
          />
          <div className="flex items-end">
            <div className="w-full rounded-2xl bg-meda-surface px-4 py-3 text-xs text-meda-ink-secondary">
              {geo.coords
                ? `Location: ${geo.coords.lat.toFixed(4)}, ${geo.coords.lng.toFixed(4)}`
                : geo.error ?? 'Location will be requested when you submit.'}
            </div>
          </div>
        </div>

        <label className="flex items-start gap-3 rounded-2xl border border-meda-ink/10 p-4">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-meda-ink/30 text-meda-primary focus:ring-meda-primary"
            checked={consentGiven}
            onChange={(e) => setConsent(e.target.checked)}
          />
          <span className="text-sm text-meda-ink-secondary">
            I consent to MEDASTER storing my name, phone number, blood group and approximate location so
            that I can be contacted for matching blood requests.
          </span>
        </label>

        {error && (
          <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>
        )}
        {success && (
          <p className="rounded-2xl bg-meda-green-soft px-4 py-3 text-sm font-medium text-meda-green-deep">
            Thank you — you are now registered as a donor.
          </p>
        )}

        <Button type="submit" loading={busy}>
          Register as donor
        </Button>
      </form>
    </Card>
  );
}
