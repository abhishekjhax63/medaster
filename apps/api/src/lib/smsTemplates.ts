/**
 * Central SMS copy for MEDASTER.
 *
 * Rules:
 *  - Keep each message short (aim for <=160 characters) so a single SMS
 *    segment is used where possible.
 *  - Never include secrets, passwords, full clinical detail or another
 *    person's personal data.
 *  - Always identify the sender as MEDASTER so recipients trust the message.
 */

const BRAND = 'MEDASTER';

/** Short, non-reversible reference so users can quote a request id on a call. */
function shortRef(id: string): string {
  return id.slice(-6).toUpperCase();
}

/** Login / signup / phone-verification one-time code. */
export function otpMessage(code: string, ttlMinutes: number): string {
  return `${BRAND}: your verification code is ${code}. It expires in ${ttlMinutes} min. Never share this code with anyone.`;
}

/** Password-reset one-time code. */
export function passwordResetMessage(code: string, ttlMinutes: number): string {
  return `${BRAND}: use code ${code} to reset your password. It expires in ${ttlMinutes} min. If you did not request this, ignore this SMS.`;
}

/** Account-security confirmation sent after a successful password change. */
export function passwordChangedMessage(): string {
  return `${BRAND} security alert: your account password was changed. If this was not you, reset your password now and contact support.`;
}

/** Confirmation that a blood request was received and is under review. */
export function bloodRequestCreatedMessage(params: {
  units: number;
  bloodGroup: string;
  component: string;
  requestId: string;
}): string {
  const component = params.component.replace(/_/g, ' ').toLowerCase();
  return `${BRAND}: your request for ${params.units} unit(s) of ${params.bloodGroup} ${component} was received and is pending review. Ref ${shortRef(params.requestId)}.`;
}

const REQUEST_STATUS_LABELS: Record<string, string> = {
  PENDING: 'pending review',
  ACCEPTED: 'accepted',
  CONTACTED: 'being followed up',
  FULFILLED: 'fulfilled',
  CANCELLED: 'cancelled',
};

/** Status change on a blood request the user raised. */
export function bloodRequestStatusMessage(params: {
  status: string;
  bloodGroup: string;
  component: string;
  requestId: string;
}): string {
  const component = params.component.replace(/_/g, ' ').toLowerCase();
  const label = REQUEST_STATUS_LABELS[params.status] ?? params.status.toLowerCase();
  return `${BRAND}: your request for ${params.bloodGroup} ${component} is now ${label}. Ref ${shortRef(params.requestId)}.`;
}

/** Welcome message after a donor registers (consent-based). */
export function donorRegisteredMessage(params: { bloodGroup: string }): string {
  return `${BRAND}: thank you for registering as a blood donor (${params.bloodGroup}). We will only contact you when a nearby patient needs your group. Reply STOP to opt out.`;
}
