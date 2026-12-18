import { Router } from 'express';
import { z } from 'zod';
import { MEDICAL_DOCUMENT_KINDS, type MedicalDocument } from '@medaster/shared-types';
import { asHandler } from '../lib/route.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { created, ok, parseOrThrow, routeParam } from '../lib/http.js';
import { requireAuth } from '../middleware/auth.js';
import { audit } from '../lib/audit.js';
import { storage } from '../providers/storage.js';
import { prisma } from '../lib/prisma.js';

export const documentsRouter = Router();

type DbDocument = NonNullable<Awaited<ReturnType<typeof prisma.medicalDocument.findFirst>>>;

function serializeDocument(doc: DbDocument): MedicalDocument {
  return {
    id: doc.id,
    userId: doc.userId,
    kind: doc.kind as MedicalDocument['kind'],
    fileName: doc.fileName,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
    url: storage.urlFor(doc.storageKey) ?? `/api/v1/documents/${encodeURIComponent(doc.storageKey)}`,
    createdAt: doc.createdAt.toISOString(),
  };
}

const uploadSchema = z.object({
  kind: z.enum(MEDICAL_DOCUMENT_KINDS),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(255),
  dataBase64: z.string().min(1),
});

const listQuerySchema = z.object({
  kind: z.enum(MEDICAL_DOCUMENT_KINDS).optional(),
  search: z.string().trim().max(255).optional(),
});

/**
 * Digital Health Locker — list a user's stored medical documents. Only the
 * owning user can enumerate their own locker; nothing is ever public.
 */
documentsRouter.get(
  '/',
  requireAuth,
  asHandler(async (req, res) => {
    const query = parseOrThrow(listQuerySchema, req.query);
    const documents = await prisma.medicalDocument.findMany({
      where: {
        userId: req.user!.id,
        deletedAt: null,
        ...(query.kind ? { kind: query.kind } : {}),
        ...(query.search ? { fileName: { contains: query.search } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    ok(res, documents.map(serializeDocument), {
      notice:
        'Documents are stored privately and linked only to your account. Extraction output is assistive and never a substitute for professional medical advice.',
    });
  }),
);

/**
 * Store a new document in the locker. Files are namespaced by user id and are
 * only ever served through the authenticated route below.
 */
documentsRouter.post(
  '/',
  requireAuth,
  asHandler(async (req, res) => {
    const input = parseOrThrow(uploadSchema, req.body);
    const buffer = Buffer.from(input.dataBase64, 'base64');
    if (buffer.byteLength === 0) throw badRequest('The uploaded file is empty.');
    if (buffer.byteLength > 10 * 1024 * 1024) throw badRequest('Document exceeds the 10 MB limit.');

    const saved = await storage.save({
      userId: req.user!.id,
      fileName: input.fileName,
      mimeType: input.mimeType,
      buffer,
    });

    const document = await prisma.medicalDocument.create({
      data: {
        userId: req.user!.id,
        kind: input.kind,
        fileName: input.fileName,
        mimeType: input.mimeType,
        sizeBytes: saved.sizeBytes,
        storageKey: saved.key,
      },
    });

    await audit({
      action: 'document.upload',
      entity: 'MedicalDocument',
      entityId: document.id,
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      metadata: { kind: input.kind, sizeBytes: saved.sizeBytes },
      req,
    });

    created(res, serializeDocument(document));
  }),
);

/**
 * Remove a document from the locker (soft delete). The stored object is kept
 * so an audit trail survives, but it immediately disappears from the locker
 * and can no longer be served.
 */
documentsRouter.delete(
  '/:id',
  requireAuth,
  asHandler(async (req, res) => {
    const id = routeParam(req, 'id');
    const document = await prisma.medicalDocument.findFirst({ where: { id, userId: req.user!.id } });
    if (!document) throw notFound('Document not found');
    await prisma.medicalDocument.update({ where: { id: document.id }, data: { deletedAt: new Date() } });
    await audit({
      action: 'document.delete',
      entity: 'MedicalDocument',
      entityId: document.id,
      actorUserId: req.user!.id,
      actorRole: req.user!.role,
      req,
    });
    ok(res, { deleted: true });
  }),
);

/**
 * Serve a stored medical document. Access is restricted to the owning user —
 * uploaded prescriptions are sensitive data and are never publicly addressable.
 */
documentsRouter.get(
  '/:key(*)',
  requireAuth,
  asHandler(async (req, res) => {
    const rawKey = req.params.key;
    if (typeof rawKey !== 'string' || rawKey.length === 0) throw notFound('Document not found');
    let key: string;
    try {
      key = decodeURIComponent(rawKey);
    } catch {
      throw badRequest('Document key is malformed.');
    }

    // Storage keys are namespaced by userId; verify ownership server-side.
    const ownsDocument =
      key.startsWith(`${req.user!.id}/`) ||
      Boolean(
        await prisma.medicalDocument.findFirst({
          where: { storageKey: key, userId: req.user!.id, deletedAt: null },
        }),
      ) ||
      Boolean(
        await prisma.aiMessageAttachment.findFirst({
          where: { storageKey: key, message: { conversation: { userId: req.user!.id } } },
        }),
      );

    if (!ownsDocument) throw forbidden('You cannot access this document.');

    try {
      const buffer = await storage.read(key);
      const fileName = key.split('/').pop() ?? 'document';
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', `inline; filename="${fileName.replace(/"/g, '')}"`);
      res.setHeader('Cache-Control', 'private, max-age=300');
      res.send(buffer);
    } catch {
      throw notFound('Document not found');
    }
  }),
);
