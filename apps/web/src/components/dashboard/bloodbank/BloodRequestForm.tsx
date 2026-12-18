'use client';

import { useState } from 'react';
import { Button, Card, Input, Select, Textarea } from '@medaster/design-system';
import {
  BLOOD_COMPONENTS,
  BLOOD_COMPONENT_LABELS,
  BLOOD_GROUPS,
  type BloodComponent,
  type BloodGroup,
  type BloodRequest,
} from '@medaster/shared-types';
import { createBloodRequestSchema } from '@medaster/validation';
import { api, errorMessage } from '@/lib/api';

export function BloodRequestForm({
  onCreated,
  onClose,
}: {
  onCreated: (request: BloodRequest) => void;
  onClose: () => void;
}) {
  const [patientName, setPatientName] = useState('');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [component, setComponent] = useState<BloodComponent>('WHOLE_BLOOD');
  const [unitsRequired, setUnits] = useState('1');
  const [hospitalName, setHospitalName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [urgency, setUrgency] = useState('URGENT');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const payload = {
      patientName: patientName.trim(),
      bloodGroup,
      component,
      unitsRequired,
      hospitalName: hospitalName.trim() || undefined,
      contactName: contactName.trim(),
      contactPhone: contactPhone.trim(),
      urgency,
      notes: notes.trim() || undefined,
    };

    const parsed = createBloodRequestSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the form');
      return;
    }

    setBusy(true);
    try {
      const created = await api.createBloodRequest(parsed.data as never);
      onCreated(created);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="border-meda-primary/30">
      <div className="mb-5 flex items-center justify-between">
        <h3 className="font-display text-lg font-semibold text-meda-ink">Raise a blood request</h3>
        <button type="button" onClick={onClose} className="text-sm text-meda-ink-muted hover:text-meda-ink">
          Close
        </button>
      </div>

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Patient name"
            value={patientName}
            onChange={(e) => setPatientName(e.target.value)}
            placeholder="Patient full name"
            requiredMark
          />
          <Input
            label="Hospital (optional)"
            value={hospitalName}
            onChange={(e) => setHospitalName(e.target.value)}
            placeholder="Hospital or facility name"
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
          <Select
            label="Component"
            value={component}
            onChange={(e) => setComponent(e.target.value as BloodComponent)}
          >
            {BLOOD_COMPONENTS.map((c) => (
              <option key={c} value={c}>
                {BLOOD_COMPONENT_LABELS[c]}
              </option>
            ))}
          </Select>
          <Input
            label="Units required"
            type="number"
            min={1}
            max={50}
            value={unitsRequired}
            onChange={(e) => setUnits(e.target.value)}
            requiredMark
          />
          <Select label="Urgency" value={urgency} onChange={(e) => setUrgency(e.target.value)}>
            <option value="NORMAL">Normal</option>
            <option value="URGENT">Urgent</option>
            <option value="CRITICAL">Critical</option>
          </Select>
          <Input
            label="Contact name"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Who should be called?"
            requiredMark
          />
          <Input
            label="Contact phone"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            placeholder="+919876543210"
            requiredMark
          />
        </div>

        <Textarea
          label="Notes (optional)"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ward, doctor, timing or any other detail that helps."
        />

        {error && (
          <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>
        )}

        <div className="flex gap-3">
          <Button type="submit" loading={busy}>
            Submit request
          </Button>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}
