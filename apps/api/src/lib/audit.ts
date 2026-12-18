import type { Request } from 'express';
import type { UserRole } from '@medaster/shared-types';
import { prisma } from './prisma.js';
import { logger } from './logger.js';
import { getRequestIp } from './http.js';

export interface AuditInput {
  actorUserId?: string | null;
  actorRole?: UserRole | null;
  action: string;
  entity: string;
  entityId?: string | null;
  metadata?: Record<string, unknown> | null;
  req?: Request;
}

/**
 * Append-only audit trail. Failures here must never break the request path,
 * so errors are swallowed and logged.
 */
export async function audit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorUserId: input.actorUserId ?? null,
        actorRole: input.actorRole ?? null,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
        metadataJson: input.metadata ? JSON.stringify(input.metadata) : null,
        ipAddress: input.req ? getRequestIp(input.req) : null,
        userAgent: input.req?.headers['user-agent'] ?? null,
      },
    });
  } catch (error) {
    logger.warn('Audit log write failed', {
      action: input.action,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
