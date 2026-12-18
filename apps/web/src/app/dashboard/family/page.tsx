'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Select,
  Skeleton,
  Textarea,
  cn,
} from '@medaster/design-system';
import {
  BLOOD_GROUPS,
  CONSENT_SCOPES,
  FAMILY_RELATIONS,
  GENDERS,
  REMINDER_FREQUENCIES,
  TIMELINE_EVENT_KINDS,
  type BloodGroup,
  type ConsentRecord,
  type ConsentScope,
  type CreateFamilyMemberRequest,
  type FamilyMember,
  type FamilyOverviewResponse,
  type FamilyRelation,
  type Gender,
  type HealthTimelineEvent,
  type MedicineReminder,
  type ReminderFrequency,
  type TimelineEventKind,
} from '@medaster/shared-types';
import { api, errorMessage } from '@/lib/api';
import { bloodGroupLabel, formatDateTime, timeAgo } from '@/lib/format';
import {
  CONSENT_SCOPE_LABELS,
  FAMILY_RELATION_LABELS,
  REMINDER_FREQUENCY_LABELS,
  TIMELINE_KIND_LABELS,
  timelineKindTone,
} from '@/lib/labels';
import { PageHeader } from '@/components/dashboard/PageHeader';

const TABS = [
  { key: 'members', label: 'Members' },
  { key: 'reminders', label: 'Reminders' },
  { key: 'timeline', label: 'Timeline' },
  { key: 'consent', label: 'Privacy & consent' },
] as const;
type TabKey = (typeof TABS)[number]['key'];

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toList(value: string): string[] {
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function genderLabel(gender: Gender): string {
  switch (gender) {
    case 'MALE':
      return 'Male';
    case 'FEMALE':
      return 'Female';
    case 'OTHER':
      return 'Other';
    default:
      return 'Undisclosed';
  }
}

export default function FamilyPage() {
  const [tab, setTab] = useState<TabKey>('members');

  const [family, setFamily] = useState<FamilyOverviewResponse | null>(null);
  const [familyLoading, setFamilyLoading] = useState(true);
  const [familyError, setFamilyError] = useState<string | null>(null);

  const [reminders, setReminders] = useState<MedicineReminder[]>([]);
  const [remindersLoading, setRemindersLoading] = useState(false);
  const [remindersError, setRemindersError] = useState<string | null>(null);

  const [timeline, setTimeline] = useState<HealthTimelineEvent[]>([]);
  const [timelineKind, setTimelineKind] = useState<TimelineEventKind | ''>('');
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [timelineError, setTimelineError] = useState<string | null>(null);

  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [consentsLoading, setConsentsLoading] = useState(false);
  const [consentsError, setConsentsError] = useState<string | null>(null);

  const loadFamily = useCallback(async () => {
    setFamilyLoading(true);
    setFamilyError(null);
    try {
      setFamily(await api.getFamily());
    } catch (err) {
      setFamilyError(errorMessage(err));
    } finally {
      setFamilyLoading(false);
    }
  }, []);

  const loadReminders = useCallback(async () => {
    setRemindersLoading(true);
    setRemindersError(null);
    try {
      setReminders(await api.listReminders());
    } catch (err) {
      setRemindersError(errorMessage(err));
    } finally {
      setRemindersLoading(false);
    }
  }, []);

  const loadTimeline = useCallback(async () => {
    setTimelineLoading(true);
    setTimelineError(null);
    try {
      setTimeline(
        await api.listTimeline({
          pageSize: 50,
          ...(timelineKind ? { kind: timelineKind } : {}),
        }),
      );
    } catch (err) {
      setTimelineError(errorMessage(err));
    } finally {
      setTimelineLoading(false);
    }
  }, [timelineKind]);

  const loadConsents = useCallback(async () => {
    setConsentsLoading(true);
    setConsentsError(null);
    try {
      setConsents(await api.listConsents());
    } catch (err) {
      setConsentsError(errorMessage(err));
    } finally {
      setConsentsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFamily();
  }, [loadFamily]);

  useEffect(() => {
    if (tab === 'reminders') void loadReminders();
    else if (tab === 'timeline') void loadTimeline();
    else if (tab === 'consent') void loadConsents();
  }, [tab, loadReminders, loadTimeline, loadConsents]);

  const memberList: FamilyMember[] = (family?.members ?? []).map((entry) => entry.member);

  const deleteMember = useCallback(
    async (id: string) => {
      await api.deleteFamilyMember(id);
      await loadFamily();
    },
    [loadFamily],
  );

  const deleteReminder = useCallback(
    async (id: string) => {
      await api.deleteReminder(id);
      await loadReminders();
    },
    [loadReminders],
  );

  const deactivateReminder = useCallback(
    async (reminder: MedicineReminder) => {
      await api.updateReminder(reminder.id, {
        medicineName: reminder.medicineName,
        startDate: reminder.startDate,
        isActive: false,
      });
      await loadReminders();
    },
    [loadReminders],
  );

  const toggleConsent = useCallback(
    async (scope: ConsentScope, granted: boolean) => {
      await api.updateConsent({ scope, granted });
      await loadConsents();
    },
    [loadConsents],
  );

  return (
    <>
      <PageHeader
        title="Family health"
        description="Family profiles are private to you — records are only shown to people you grant consent to. Timeline entries are self-reported unless a connected provider recorded them."
      />

      <div className="mb-6 inline-flex flex-wrap gap-1 rounded-full border border-meda-ink/10 bg-meda-surface p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn(
              'rounded-full px-4 py-2 text-sm font-medium transition-colors',
              tab === t.key
                ? 'bg-white text-meda-ink shadow-soft'
                : 'text-meda-ink-secondary hover:text-meda-ink',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'members' && (
        <MembersTab
          family={family}
          loading={familyLoading}
          error={familyError}
          onReload={loadFamily}
          onDelete={deleteMember}
        />
      )}
      {tab === 'reminders' && (
        <RemindersTab
          reminders={reminders}
          loading={remindersLoading}
          error={remindersError}
          members={memberList}
          onReload={loadReminders}
          onDelete={deleteReminder}
          onDeactivate={deactivateReminder}
        />
      )}
      {tab === 'timeline' && (
        <TimelineTab
          events={timeline}
          loading={timelineLoading}
          error={timelineError}
          kind={timelineKind}
          onKindChange={setTimelineKind}
          members={memberList}
          onReload={loadTimeline}
        />
      )}
      {tab === 'consent' && (
        <ConsentTab
          consents={consents}
          loading={consentsLoading}
          error={consentsError}
          onToggle={toggleConsent}
        />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Members                                                             */
/* ------------------------------------------------------------------ */

function MembersTab({
  family,
  loading,
  error,
  onReload,
  onDelete,
}: {
  family: FamilyOverviewResponse | null;
  loading: boolean;
  error: string | null;
  onReload: () => Promise<void> | void;
  onDelete: (id: string) => Promise<void>;
}) {
  return (
    <div className="space-y-6">
      {family?.notice && (
        <p className="rounded-2xl bg-meda-surface px-4 py-3 text-xs leading-relaxed text-meda-ink-secondary">
          {family.notice}
        </p>
      )}

      <Card>
        <h2 className="font-display text-lg font-semibold text-meda-ink">Add a family member</h2>
        <p className="mt-1 text-sm text-meda-ink-secondary">
          Profiles you add here stay private to you until you share them.
        </p>
        <FamilyMemberForm onCreated={onReload} />
      </Card>

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-56" />
          ))}
        </div>
      ) : error ? (
        <ErrorState description={error} onRetry={onReload} />
      ) : !family || family.members.length === 0 ? (
        <Card>
          <EmptyState
            title="No family members yet"
            description="Add a family member above to start tracking their health privately."
          />
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {family.members.map(({ member, reminders, recentEvents }) => (
            <MemberCard
              key={member.id}
              member={member}
              reminderCount={reminders.length}
              recentEvents={recentEvents}
              onDelete={() => onDelete(member.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function MemberCard({
  member,
  reminderCount,
  recentEvents,
  onDelete,
}: {
  member: FamilyMember;
  reminderCount: number;
  recentEvents: HealthTimelineEvent[];
  onDelete: () => Promise<void>;
}) {
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (!window.confirm(`Remove ${member.fullName}? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      await onDelete();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Card interactive={false} className="flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-meda-ink">{member.fullName}</h3>
          <p className="mt-0.5 text-sm text-meda-ink-secondary">
            {FAMILY_RELATION_LABELS[member.relation]}
          </p>
        </div>
        {member.identityMasked && <Badge tone="warning">Identity masked</Badge>}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs uppercase tracking-wide text-meda-ink-muted">Blood group</dt>
          <dd className="mt-0.5 text-meda-ink">
            {member.bloodGroup ? bloodGroupLabel(member.bloodGroup) : '—'}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-meda-ink-muted">Gender</dt>
          <dd className="mt-0.5 text-meda-ink">
            {member.gender ? genderLabel(member.gender) : '—'}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-meda-ink-muted">Date of birth</dt>
          <dd className="mt-0.5 text-meda-ink">
            {member.dateOfBirth ? formatDateTime(member.dateOfBirth) : 'not set'}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-meda-ink-muted">Emergency contact</dt>
          <dd className="mt-0.5 text-meda-ink">
            {member.emergencyContactPhone ? (
              <a
                href={`tel:${member.emergencyContactPhone}`}
                className="text-meda-green-deep hover:underline"
              >
                {member.emergencyContactPhone}
              </a>
            ) : (
              'not set'
            )}
          </dd>
        </div>
      </dl>

      <div className="mt-4 space-y-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-meda-ink-muted">Allergies</p>
          <div className="mt-1.5">
            <Chips items={member.allergies} emptyLabel="None recorded" />
          </div>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-meda-ink-muted">Conditions</p>
          <div className="mt-1.5">
            <Chips items={member.conditions} emptyLabel="None recorded" />
          </div>
        </div>
      </div>

      <div className="mt-4 border-t border-meda-ink/8 pt-4">
        <div className="flex items-center justify-between gap-3">
          <Badge tone="neutral">
            {reminderCount} reminder{reminderCount === 1 ? '' : 's'}
          </Badge>
          <Button size="sm" variant="outline" loading={deleting} onClick={handleDelete}>
            Remove
          </Button>
        </div>
        {recentEvents.length > 0 && (
          <ul className="mt-3 space-y-2">
            {recentEvents.slice(0, 3).map((event) => (
              <li key={event.id} className="flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-medium text-meda-ink">{event.title}</p>
                  <p className="text-meda-ink-muted">{formatDateTime(event.occurredAt)}</p>
                </div>
                <Badge tone={timelineKindTone(event.kind)}>{TIMELINE_KIND_LABELS[event.kind]}</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

function FamilyMemberForm({ onCreated }: { onCreated: () => Promise<void> | void }) {
  const [fullName, setFullName] = useState('');
  const [relation, setRelation] = useState<FamilyRelation | ''>('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<Gender | ''>('');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup | ''>('');
  const [allergies, setAllergies] = useState('');
  const [conditions, setConditions] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim() || !relation) {
      setError('Full name and relation are required.');
      return;
    }
    setSaving(true);
    setError(null);
    setOk(false);
    try {
      const body: CreateFamilyMemberRequest = {
        fullName: fullName.trim(),
        relation,
        ...(dateOfBirth ? { dateOfBirth: new Date(dateOfBirth).toISOString() } : {}),
        ...(gender ? { gender } : {}),
        ...(bloodGroup ? { bloodGroup } : {}),
        ...(toList(allergies).length ? { allergies: toList(allergies) } : {}),
        ...(toList(conditions).length ? { conditions: toList(conditions) } : {}),
        ...(emergencyContactPhone.trim()
          ? { emergencyContactPhone: emergencyContactPhone.trim() }
          : {}),
      };
      await api.createFamilyMember(body);
      setFullName('');
      setRelation('');
      setDateOfBirth('');
      setGender('');
      setBloodGroup('');
      setAllergies('');
      setConditions('');
      setEmergencyContactPhone('');
      setOk(true);
      await onCreated();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 grid gap-4 sm:grid-cols-2">
      <Input
        label="Full name"
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
        required
      />
      <Select
        label="Relation"
        value={relation}
        onChange={(e) => setRelation(e.target.value as FamilyRelation)}
        required
      >
        <option value="">Select relation</option>
        {FAMILY_RELATIONS.map((r) => (
          <option key={r} value={r}>
            {FAMILY_RELATION_LABELS[r]}
          </option>
        ))}
      </Select>
      <Input
        label="Date of birth"
        type="date"
        value={dateOfBirth}
        onChange={(e) => setDateOfBirth(e.target.value)}
      />
      <Select label="Gender" value={gender} onChange={(e) => setGender(e.target.value as Gender)}>
        <option value="">Not set</option>
        {GENDERS.map((g) => (
          <option key={g} value={g}>
            {genderLabel(g)}
          </option>
        ))}
      </Select>
      <Select
        label="Blood group"
        value={bloodGroup}
        onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
      >
        <option value="">Not set</option>
        {BLOOD_GROUPS.map((b) => (
          <option key={b} value={b}>
            {bloodGroupLabel(b)}
          </option>
        ))}
      </Select>
      <Input
        label="Emergency contact phone"
        value={emergencyContactPhone}
        onChange={(e) => setEmergencyContactPhone(e.target.value)}
      />
      <Input
        label="Allergies"
        hint="Comma-separated"
        value={allergies}
        onChange={(e) => setAllergies(e.target.value)}
      />
      <Input
        label="Conditions"
        hint="Comma-separated"
        value={conditions}
        onChange={(e) => setConditions(e.target.value)}
      />
      <div className="flex items-center gap-3 sm:col-span-2">
        <Button type="submit" loading={saving}>
          Add member
        </Button>
        {ok && <span className="text-sm text-meda-green-deep">Member added.</span>}
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Reminders                                                           */
/* ------------------------------------------------------------------ */

function RemindersTab({
  reminders,
  loading,
  error,
  members,
  onReload,
  onDelete,
  onDeactivate,
}: {
  reminders: MedicineReminder[];
  loading: boolean;
  error: string | null;
  members: FamilyMember[];
  onReload: () => Promise<void> | void;
  onDelete: (id: string) => Promise<void>;
  onDeactivate: (reminder: MedicineReminder) => Promise<void>;
}) {
  return (
    <div className="space-y-6">
      <Card>
        <h2 className="font-display text-lg font-semibold text-meda-ink">Add a medicine reminder</h2>
        <ReminderForm members={members} onCreated={onReload} />
      </Card>

      {loading ? (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : error ? (
        <ErrorState description={error} onRetry={onReload} />
      ) : reminders.length === 0 ? (
        <Card>
          <EmptyState
            title="No reminders yet"
            description="Add a reminder above to help you or a family member stay on schedule."
          />
        </Card>
      ) : (
        <ul className="space-y-3">
          {reminders.map((reminder) => (
            <li key={reminder.id}>
              <ReminderCard
                reminder={reminder}
                memberName={members.find((m) => m.id === reminder.familyMemberId)?.fullName ?? null}
                onDelete={() => onDelete(reminder.id)}
                onDeactivate={() => onDeactivate(reminder)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ReminderCard({
  reminder,
  memberName,
  onDelete,
  onDeactivate,
}: {
  reminder: MedicineReminder;
  memberName: string | null;
  onDelete: () => Promise<void>;
  onDeactivate: () => Promise<void>;
}) {
  const [busy, setBusy] = useState<'delete' | 'deactivate' | null>(null);

  async function wrap(kind: 'delete' | 'deactivate', fn: () => Promise<void>) {
    setBusy(kind);
    try {
      await fn();
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card interactive={false}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-meda-ink">{reminder.medicineName}</h3>
          <p className="mt-0.5 text-sm text-meda-ink-secondary">
            {reminder.dosage ?? 'Dosage not set'}
            {memberName ? ` · for ${memberName}` : ''}
          </p>
        </div>
        <Badge tone={reminder.isActive ? 'success' : 'neutral'} dot>
          {reminder.isActive ? 'Active' : 'Inactive'}
        </Badge>
      </div>

      {reminder.instructions && (
        <p className="mt-2 text-sm text-meda-ink-secondary">{reminder.instructions}</p>
      )}

      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-xs uppercase tracking-wide text-meda-ink-muted">Frequency</dt>
          <dd className="mt-0.5 text-meda-ink">{REMINDER_FREQUENCY_LABELS[reminder.frequency]}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-meda-ink-muted">Times</dt>
          <dd className="mt-0.5 text-meda-ink">
            {reminder.times.length > 0 ? reminder.times.join(', ') : '—'}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-meda-ink-muted">Days</dt>
          <dd className="mt-0.5 text-meda-ink">
            {reminder.daysOfWeek.length > 0
              ? reminder.daysOfWeek.map((d) => DAY_LABELS[d] ?? d).join(', ')
              : '—'}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-meda-ink-muted">Last taken</dt>
          <dd className="mt-0.5 text-meda-ink">
            {reminder.lastTakenAt ? timeAgo(reminder.lastTakenAt) : 'not recorded'}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-meda-ink-muted">Starts</dt>
          <dd className="mt-0.5 text-meda-ink">{formatDateTime(reminder.startDate)}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-meda-ink-muted">Ends</dt>
          <dd className="mt-0.5 text-meda-ink">
            {reminder.endDate ? formatDateTime(reminder.endDate) : 'no end date'}
          </dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-meda-ink/8 pt-4">
        <Button
          size="sm"
          variant="outline"
          loading={busy === 'deactivate'}
          disabled={!reminder.isActive}
          onClick={() => wrap('deactivate', onDeactivate)}
        >
          Deactivate
        </Button>
        <Button
          size="sm"
          variant="outline"
          loading={busy === 'delete'}
          onClick={() => wrap('delete', onDelete)}
        >
          Delete
        </Button>
      </div>
    </Card>
  );
}

function ReminderForm({
  members,
  onCreated,
}: {
  members: FamilyMember[];
  onCreated: () => Promise<void> | void;
}) {
  const [medicineName, setMedicineName] = useState('');
  const [dosage, setDosage] = useState('');
  const [instructions, setInstructions] = useState('');
  const [frequency, setFrequency] = useState<ReminderFrequency>('DAILY');
  const [times, setTimes] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [familyMemberId, setFamilyMemberId] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!medicineName.trim() || !startDate) {
      setError('Medicine name and a start date are required.');
      return;
    }
    setSaving(true);
    setError(null);
    setOk(false);
    try {
      await api.createReminder({
        medicineName: medicineName.trim(),
        ...(dosage.trim() ? { dosage: dosage.trim() } : {}),
        ...(instructions.trim() ? { instructions: instructions.trim() } : {}),
        frequency,
        ...(toList(times).length ? { times: toList(times) } : {}),
        startDate: new Date(startDate).toISOString(),
        ...(endDate ? { endDate: new Date(endDate).toISOString() } : {}),
        ...(familyMemberId ? { familyMemberId } : {}),
        isActive,
      });
      setMedicineName('');
      setDosage('');
      setInstructions('');
      setFrequency('DAILY');
      setTimes('');
      setStartDate('');
      setEndDate('');
      setFamilyMemberId('');
      setIsActive(true);
      setOk(true);
      await onCreated();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 grid gap-4 sm:grid-cols-2">
      <Input
        label="Medicine name"
        value={medicineName}
        onChange={(e) => setMedicineName(e.target.value)}
        required
      />
      <Input label="Dosage" value={dosage} onChange={(e) => setDosage(e.target.value)} />
      <Select
        label="Frequency"
        value={frequency}
        onChange={(e) => setFrequency(e.target.value as ReminderFrequency)}
      >
        {REMINDER_FREQUENCIES.map((f) => (
          <option key={f} value={f}>
            {REMINDER_FREQUENCY_LABELS[f]}
          </option>
        ))}
      </Select>
      <Input
        label="Times"
        hint="Comma-separated 24-hour times, e.g. 08:00, 20:00"
        value={times}
        onChange={(e) => setTimes(e.target.value)}
      />
      <Input
        label="Start date"
        type="date"
        value={startDate}
        onChange={(e) => setStartDate(e.target.value)}
        required
      />
      <Input
        label="End date (optional)"
        type="date"
        value={endDate}
        onChange={(e) => setEndDate(e.target.value)}
      />
      <Select
        label="For family member (optional)"
        value={familyMemberId}
        onChange={(e) => setFamilyMemberId(e.target.value)}
      >
        <option value="">Myself</option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.fullName}
          </option>
        ))}
      </Select>
      <Input
        label="Instructions"
        value={instructions}
        onChange={(e) => setInstructions(e.target.value)}
      />
      <label className="flex items-center gap-3 rounded-2xl border border-meda-ink/10 p-3 sm:col-span-2">
        <input
          type="checkbox"
          className="h-4 w-4 rounded border-meda-ink/30 text-meda-primary focus:ring-meda-primary"
          checked={isActive}
          onChange={(e) => setIsActive(e.target.checked)}
        />
        <span className="text-sm text-meda-ink-secondary">Reminder is active</span>
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <Button type="submit" loading={saving}>
          Add reminder
        </Button>
        {ok && <span className="text-sm text-meda-green-deep">Reminder added.</span>}
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Timeline                                                            */
/* ------------------------------------------------------------------ */

function TimelineTab({
  events,
  loading,
  error,
  kind,
  onKindChange,
  members,
  onReload,
}: {
  events: HealthTimelineEvent[];
  loading: boolean;
  error: string | null;
  kind: TimelineEventKind | '';
  onKindChange: (kind: TimelineEventKind | '') => void;
  members: FamilyMember[];
  onReload: () => Promise<void> | void;
}) {
  return (
    <div className="space-y-6">
      <Card>
        <h2 className="font-display text-lg font-semibold text-meda-ink">Log a timeline entry</h2>
        <p className="mt-1 text-sm text-meda-ink-secondary">
          Self-reported entries are labelled as such unless a connected provider recorded them.
        </p>
        <TimelineEventForm members={members} onCreated={onReload} />
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Select
          label="Filter by kind"
          value={kind}
          onChange={(e) => onKindChange(e.target.value as TimelineEventKind | '')}
          className="max-w-xs"
        >
          <option value="">All kinds</option>
          {TIMELINE_EVENT_KINDS.map((k) => (
            <option key={k} value={k}>
              {TIMELINE_KIND_LABELS[k]}
            </option>
          ))}
        </Select>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : error ? (
        <ErrorState description={error} onRetry={onReload} />
      ) : events.length === 0 ? (
        <Card>
          <EmptyState
            title="Nothing recorded yet"
            description="Log a consultation, diagnostic or note above and it will appear here."
          />
        </Card>
      ) : (
        <ol className="relative space-y-4 border-l border-meda-ink/12 pl-6">
          {events.map((event) => (
            <li key={event.id} className="relative">
              <span className="absolute -left-[31px] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-meda-primary" />
              <div className="rounded-2xl border border-meda-ink/8 bg-white px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={timelineKindTone(event.kind)}>{TIMELINE_KIND_LABELS[event.kind]}</Badge>
                  <span className="text-xs text-meda-ink-muted">{formatDateTime(event.occurredAt)}</span>
                </div>
                <p className="mt-2 text-sm font-semibold text-meda-ink">{event.title}</p>
                {event.summary && (
                  <p className="mt-1 text-sm text-meda-ink-secondary">{event.summary}</p>
                )}
                {event.sourceType && (
                  <p className="mt-1.5 text-xs text-meda-ink-muted">Source: {event.sourceType}</p>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function TimelineEventForm({
  members,
  onCreated,
}: {
  members: FamilyMember[];
  onCreated: () => Promise<void> | void;
}) {
  const [kind, setKind] = useState<TimelineEventKind>('NOTE');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [occurredAt, setOccurredAt] = useState('');
  const [familyMemberId, setFamilyMemberId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError('A title is required.');
      return;
    }
    setSaving(true);
    setError(null);
    setOk(false);
    try {
      await api.logTimelineEvent({
        kind,
        title: title.trim(),
        ...(summary.trim() ? { summary: summary.trim() } : {}),
        ...(occurredAt ? { occurredAt: new Date(occurredAt).toISOString() } : {}),
        ...(familyMemberId ? { familyMemberId } : {}),
      });
      setKind('NOTE');
      setTitle('');
      setSummary('');
      setOccurredAt('');
      setFamilyMemberId('');
      setOk(true);
      await onCreated();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 grid gap-4 sm:grid-cols-2">
      <Select
        label="Kind"
        value={kind}
        onChange={(e) => setKind(e.target.value as TimelineEventKind)}
      >
        {TIMELINE_EVENT_KINDS.map((k) => (
          <option key={k} value={k}>
            {TIMELINE_KIND_LABELS[k]}
          </option>
        ))}
      </Select>
      <Select
        label="Family member (optional)"
        value={familyMemberId}
        onChange={(e) => setFamilyMemberId(e.target.value)}
      >
        <option value="">Myself</option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.fullName}
          </option>
        ))}
      </Select>
      <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
      <Input
        label="Occurred at"
        type="datetime-local"
        value={occurredAt}
        onChange={(e) => setOccurredAt(e.target.value)}
      />
      <div className="sm:col-span-2">
        <Textarea
          label="Summary"
          rows={2}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
        />
      </div>
      <div className="flex items-center gap-3 sm:col-span-2">
        <Button type="submit" loading={saving}>
          Log entry
        </Button>
        {ok && <span className="text-sm text-meda-green-deep">Entry logged.</span>}
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Privacy & consent                                                   */
/* ------------------------------------------------------------------ */

function ConsentTab({
  consents,
  loading,
  error,
  onToggle,
}: {
  consents: ConsentRecord[];
  loading: boolean;
  error: string | null;
  onToggle: (scope: ConsentScope, granted: boolean) => Promise<void>;
}) {
  const byScope = new Map(consents.map((c) => [c.scope, c]));

  return (
    <div className="space-y-6">
      <p className="rounded-2xl bg-meda-surface px-4 py-3 text-xs leading-relaxed text-meda-ink-secondary">
        Every change to consent below is recorded in a consent log with a timestamp, so you have a
        record of what you granted and when. You can withdraw consent at any time.
      </p>

      {loading ? (
        <Skeleton className="h-64" />
      ) : error ? (
        <ErrorState description={error} onRetry={() => onToggle('DATA_PROCESSING', byScope.get('DATA_PROCESSING')?.granted ?? false)} />
      ) : (
        <Card>
          <ul className="divide-y divide-meda-ink/8">
            {CONSENT_SCOPES.map((scope) => {
              const record = byScope.get(scope);
              const granted = record?.granted ?? false;
              return (
                <li
                  key={scope}
                  className="flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-meda-ink">{CONSENT_SCOPE_LABELS[scope]}</p>
                    <p className="mt-1 text-xs text-meda-ink-muted">
                      {granted ? 'Granted' : 'Not granted'} · updated{' '}
                      {record ? timeAgo(record.updatedAt) : 'never listed'}
                    </p>
                    <p className="mt-0.5 text-xs text-meda-ink-muted">
                      {record?.grantedAt
                        ? `Granted ${formatDateTime(record.grantedAt)}`
                        : 'No grant recorded'}
                      {record?.revokedAt ? ` · Revoked ${formatDateTime(record.revokedAt)}` : ''}
                    </p>
                  </div>
                  <ConsentToggle scope={scope} granted={granted} onToggle={onToggle} />
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}

function ConsentToggle({
  scope,
  granted,
  onToggle,
}: {
  scope: ConsentScope;
  granted: boolean;
  onToggle: (scope: ConsentScope, granted: boolean) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);

  return (
    <label className="inline-flex shrink-0 cursor-pointer items-center gap-2">
      <input
        type="checkbox"
        className="h-4 w-4 rounded border-meda-ink/30 text-meda-primary focus:ring-meda-primary"
        checked={granted}
        disabled={busy}
        onChange={async (e) => {
          setBusy(true);
          try {
            await onToggle(scope, e.target.checked);
          } finally {
            setBusy(false);
          }
        }}
      />
      <span className="text-sm text-meda-ink-secondary">{granted ? 'On' : 'Off'}</span>
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Shared                                                              */
/* ------------------------------------------------------------------ */

function Chips({ items, emptyLabel = '—' }: { items: string[]; emptyLabel?: string }) {
  if (items.length === 0) {
    return <span className="text-xs text-meda-ink-muted">{emptyLabel}</span>;
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item, i) => (
        <span
          key={`${item}-${i}`}
          className="rounded-full border border-meda-ink/10 bg-meda-surface px-2.5 py-1 text-xs text-meda-ink-secondary"
        >
          {item}
        </span>
      ))}
    </div>
  );
}
