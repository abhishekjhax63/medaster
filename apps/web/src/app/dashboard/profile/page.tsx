'use client';

import { useEffect, useState } from 'react';
import { Badge, Button, Card, Input, Select } from '@medaster/design-system';
import { ALERT_LANGUAGES, GENDERS, type UserProfile } from '@medaster/shared-types';
import { updateProfileSchema } from '@medaster/validation';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useGeolocation } from '@/lib/geo';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { MapEmbed } from '@/components/MapEmbed';
import { formatDateTime, initials } from '@/lib/format';

const ROLE_LABELS: Record<string, string> = {
  PATIENT: 'Patient',
  DONOR: 'Blood donor',
  HOSPITAL_ADMIN: 'Hospital administrator',
  HOSPITAL_STAFF: 'Hospital staff',
  BLOOD_BANK_ADMIN: 'Blood bank administrator',
  LAB_ADMIN: 'Diagnostic lab administrator',
  DOCTOR: 'Doctor',
  PLATFORM_ADMIN: 'Platform administrator',
};

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  hi: 'हिन्दी (Hindi)',
  mr: 'मराठी (Marathi)',
  ta: 'தமிழ் (Tamil)',
  te: 'తెలుగు (Telugu)',
  bn: 'বাংলা (Bengali)',
  kn: 'ಕನ್ನಡ (Kannada)',
};

export default function ProfilePage() {
  const { user, profile, refresh } = useAuth();
  const geo = useGeolocation();

  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState('');
  const [preferredLanguage, setLanguage] = useState('en');
  const [address, setAddress] = useState('');
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName ?? '');
    setGender(profile.gender ?? '');
    setLanguage(profile.preferredLanguage ?? 'en');
    setAddress(profile.address?.formatted ?? '');
    setLocation(profile.location ?? null);
  }, [profile]);

  useEffect(() => {
    if (geo.coords) setLocation(geo.coords);
  }, [geo.coords]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    const payload = {
      fullName: fullName.trim(),
      ...(gender ? { gender } : {}),
      preferredLanguage,
      address: address.trim() || undefined,
      ...(location ? { location } : {}),
    };

    const parsed = updateProfileSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the form');
      return;
    }

    setBusy(true);
    try {
      await api.updateProfile(parsed.data as never);
      await refresh();
      setSuccess(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const displayName = profile?.fullName || user?.email || user?.phone || 'MEDASTER user';

  return (
    <>
      <PageHeader title="Profile" description="Your account details and how MEDASTER reaches you." />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <h2 className="font-display text-lg font-semibold text-meda-ink">Personal details</h2>

          <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
            <Input
              label="Full name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              requiredMark
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Gender" value={gender} onChange={(e) => setGender(e.target.value)}>
                <option value="">Prefer not to say</option>
                {GENDERS.map((g) => (
                  <option key={g} value={g}>
                    {g.charAt(0) + g.slice(1).toLowerCase()}
                  </option>
                ))}
              </Select>
              <Select
                label="Preferred language"
                value={preferredLanguage}
                onChange={(e) => setLanguage(e.target.value)}
                hint="Used for alerts and MEDASTER AI replies."
              >
                {ALERT_LANGUAGES.map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_LABELS[code] ?? code}
                  </option>
                ))}
              </Select>
            </div>

            <Input
              label="Address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Flat, street, area, city"
            />

            <div className="rounded-2xl border border-meda-ink/10 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-meda-ink">Saved location</p>
                  <p className="mt-0.5 text-xs text-meda-ink-muted">
                    {location
                      ? `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`
                      : 'No location saved yet.'}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  loading={geo.loading}
                  onClick={() => geo.request()}
                >
                  Use my current location
                </Button>
              </div>
              <div className="mt-4">
                <MapEmbed lat={location?.lat} lng={location?.lng} height={180} label="Saved location" />
              </div>
            </div>

            {error && (
              <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>
            )}
            {success && (
              <p className="rounded-2xl bg-meda-green-soft px-4 py-3 text-sm font-medium text-meda-green-deep">
                Profile updated.
              </p>
            )}

            <Button type="submit" loading={busy}>
              Save changes
            </Button>
          </form>
        </Card>

        <div className="space-y-6">
          <Card>
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-meda-lavender to-meda-blush text-lg font-bold text-meda-ink">
                {initials(displayName)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-meda-ink">{displayName}</p>
                <p className="truncate text-sm text-meda-ink-muted">{user?.email ?? user?.phone}</p>
              </div>
            </div>

            <div className="mt-5 space-y-3 border-t border-meda-ink/8 pt-5 text-sm">
              <Row label="Role" value={ROLE_LABELS[user?.role ?? 'PATIENT'] ?? user?.role ?? '—'} />
              <Row label="Email verified" value={user?.isEmailVerified ? 'Yes' : 'No'} />
              <Row label="Phone verified" value={user?.isPhoneVerified ? 'Yes' : 'No'} />
              <Row label="Account created" value={formatDateTime(user?.createdAt)} />
            </div>
          </Card>

          <Card>
            <h3 className="text-sm font-semibold text-meda-ink">Account status</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge tone={user?.isActive ? 'success' : 'danger'} dot>
                {user?.isActive ? 'Active' : 'Disabled'}
              </Badge>
              {profile?.preferredLanguage && (
                <Badge tone="neutral">{profile.preferredLanguage.toUpperCase()} alerts</Badge>
              )}
            </div>
            <p className="mt-4 text-xs leading-relaxed text-meda-ink-muted">
              Password changes and phone verification are handled from the account settings in the
              mobile app.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-meda-ink-muted">{label}</span>
      <span className="font-medium text-meda-ink">{value}</span>
    </div>
  );
}
