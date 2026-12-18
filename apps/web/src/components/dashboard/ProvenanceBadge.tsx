'use client';

import { Badge, cn } from '@medaster/design-system';
import type { Provenance } from '@medaster/shared-types';
import { timeAgo } from '@/lib/format';
import {
  freshnessLabel,
  freshnessTone,
  recordSourceLabel,
  verificationLabel,
  verificationTone,
} from '@/lib/labels';

/**
 * Renders the honesty contract for a dynamic record: where the data came from,
 * how it was verified, how fresh it is, and whether it is demo data. A record
 * with no source or timestamp is never presented as live or verified.
 */
export function ProvenanceBadge({
  provenance,
  className,
  showUpdated = true,
}: {
  provenance: Provenance;
  className?: string;
  showUpdated?: boolean;
}) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {provenance.isDemo && <Badge tone="accent">DEMO</Badge>}
      <Badge tone={provenance.source === 'UNKNOWN' ? 'neutral' : 'info'} dot={provenance.source === 'OSM'}>
        {provenance.source === 'UNKNOWN' ? 'Source unknown' : recordSourceLabelPlainSafe(provenance.source)}
      </Badge>
      <Badge tone={verificationTone(provenance.verificationStatus)}>
        {verificationLabel(provenance.verificationStatus)}
      </Badge>
      <Badge tone={freshnessTone(provenance.freshness)} dot>
        {freshnessLabel(provenance.freshness)}
      </Badge>
      {showUpdated && (
        <span className="text-[11px] text-meda-ink-muted">
          {provenance.lastUpdatedAt ? `updated ${timeAgo(provenance.lastUpdatedAt)}` : 'never updated'}
        </span>
      )}
      {provenance.sourceUrl && (
        <a
          href={provenance.sourceUrl}
          target="_blank"
          rel="noreferrer noopener"
          className="text-[11px] font-medium text-meda-green-deep hover:underline"
        >
          View source
        </a>
      )}
    </div>
  );
}

/** Provenance.source is a free string; map the known enum values, otherwise show as-is. */
function recordSourceLabelPlainSafe(source: string): string {
  if (source === 'OSM' || source === 'HIS' || source === 'PARTNER' || source === 'PLATFORM') {
    return recordSourceLabel(source);
  }
  return source.replace(/_/g, ' ');
}
