import { Router } from 'express';
import type { AiConversation, AiMessage, MedicalDocument, MedicineInfo, PrescriptionExtraction } from '@medaster/shared-types';
import {
  explainMedicineSchema,
  explainPrescriptionSchema,
  sendAiMessageSchema,
} from '@medaster/validation';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { asHandler } from '../lib/route.js';
import { created, ok, parseOrThrow } from '../lib/http.js';
import { badRequest, notFound } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { audit } from '../lib/audit.js';
import { storage } from '../providers/storage.js';
import { aiProvider, buildSafetyMeta, type ChatImage, type ChatTurn } from '../providers/ai.js';
import { env, isDemoMode } from '../env.js';

export const aiRouter = Router();

type DbConversation = Awaited<ReturnType<typeof prisma.aiConversation.findFirst>>;
type DbMessage = Awaited<ReturnType<typeof prisma.aiMessage.findFirst<{ include: { attachments: true } }>>>;

function serializeConversation(c: NonNullable<DbConversation>, preview?: string): AiConversation {
  return {
    id: c.id,
    userId: c.userId,
    title: c.title,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    lastMessagePreview: preview,
  };
}

function serializeMessage(m: NonNullable<DbMessage>): AiMessage {
  return {
    id: m.id,
    conversationId: m.conversationId,
    role: m.role as AiMessage['role'],
    kind: m.kind as AiMessage['kind'],
    content: m.content,
    attachments: (m.attachments ?? []).map((a) => ({
      id: a.id,
      kind: a.kind as 'IMAGE' | 'DOCUMENT',
      fileName: a.fileName,
      mimeType: a.mimeType,
      sizeBytes: a.sizeBytes,
      url: `/api/v1/documents/${encodeURIComponent(a.storageKey)}`,
    })),
    safety: m.safetyMeta ? (JSON.parse(m.safetyMeta) as AiMessage['safety']) : undefined,
    createdAt: m.createdAt.toISOString(),
  };
}

aiRouter.get(
  '/conversations',
  requireAuth,
  asHandler(async (req, res) => {
    const conversations = await prisma.aiConversation.findMany({
      where: { userId: req.user!.id, deletedAt: null },
      orderBy: { updatedAt: 'desc' },
      take: 50,
    });
    ok(res, conversations.map((c) => serializeConversation(c)));
  }),
);

aiRouter.post(
  '/conversations',
  requireAuth,
  asHandler(async (req, res) => {
    const input = parseOrThrow(z.object({ title: z.string().trim().max(120).optional() }), req.body);
    const conversation = await prisma.aiConversation.create({
      data: { userId: req.user!.id, title: input.title ?? 'New conversation' },
    });
    created(res, serializeConversation(conversation));
  }),
);

aiRouter.get(
  '/conversations/:id/messages',
  requireAuth,
  asHandler(async (req, res) => {
    const conversation = await prisma.aiConversation.findFirst({
      where: { id: req.params.id, userId: req.user!.id, deletedAt: null },
    });
    if (!conversation) throw notFound('Conversation not found');
    const messages = await prisma.aiMessage.findMany({
      where: { conversationId: conversation.id },
      include: { attachments: true },
      orderBy: { createdAt: 'asc' },
    });
    ok(res, messages.map((m) => serializeMessage(m)), {
      disclaimer: buildSafetyMeta('').disclaimer,
    });
  }),
);

aiRouter.delete(
  '/conversations/:id',
  requireAuth,
  asHandler(async (req, res) => {
    const conversation = await prisma.aiConversation.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
    });
    if (!conversation) throw notFound('Conversation not found');
    await prisma.aiConversation.update({ where: { id: conversation.id }, data: { deletedAt: new Date() } });
    ok(res, { deleted: true });
  }),
);

aiRouter.post(
  '/messages',
  requireAuth,
  asHandler(async (req, res) => {
    const input = parseOrThrow(sendAiMessageSchema, req.body);

    let conversation = input.conversationId
      ? await prisma.aiConversation.findFirst({ where: { id: input.conversationId, userId: req.user!.id, deletedAt: null } })
      : null;
    if (!conversation) {
      conversation = await prisma.aiConversation.create({
        data: { userId: req.user!.id, title: input.content.slice(0, 60) || 'New conversation' },
      });
    }

    // Persist the user message (+ any attachments written through the storage adapter).
    const userMessage = await prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: 'USER',
        kind: input.attachments?.length ? 'IMAGE' : 'TEXT',
        content: input.content,
      },
    });

    if (input.attachments?.length) {
      for (const attachment of input.attachments) {
        const buffer = Buffer.from(attachment.dataBase64, 'base64');
        if (buffer.byteLength > 10 * 1024 * 1024) throw badRequest('Attachment exceeds the 10 MB limit.');
        const saved = await storage.save({
          userId: req.user!.id,
          fileName: attachment.fileName,
          mimeType: attachment.mimeType,
          buffer,
        });
        await prisma.aiMessageAttachment.create({
          data: {
            messageId: userMessage.id,
            kind: attachment.kind,
            fileName: attachment.fileName,
            mimeType: attachment.mimeType,
            sizeBytes: saved.sizeBytes,
            storageKey: saved.key,
          },
        });
      }
    }

    // Build conversation history for context. A tighter window keeps replies fast
    // while still carrying enough context to follow the conversation.
    const history = await prisma.aiMessage.findMany({
      where: { conversationId: conversation.id, role: { in: ['USER', 'ASSISTANT'] } },
      orderBy: { createdAt: 'desc' },
      take: 8,
    });
    const turns: ChatTurn[] = history
      .reverse()
      .map((m) => ({ role: m.role.toLowerCase() as 'user' | 'assistant', content: m.content }));

    // Attach the just-uploaded media to the latest user turn so the model can
    // actually see it (images / PDFs) — history turns stay text-only for speed.
    if (input.attachments?.length) {
      const lastUserTurn = [...turns].reverse().find((t) => t.role === 'user');
      if (lastUserTurn) {
        const images: ChatImage[] = [];
        for (const attachment of input.attachments) {
          if (attachment.kind === 'DOCUMENT' && !attachment.mimeType.startsWith('image/')) continue;
          images.push({
            dataBase64: attachment.dataBase64,
            mimeType: attachment.mimeType,
          });
        }
        if (images.length > 0) lastUserTurn.images = images;
      }
    }

    const aiResult = await aiProvider.chat(turns);

    const assistantMessage = await prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: 'ASSISTANT',
        kind: 'TEXT',
        content: aiResult.content,
        safetyMeta: JSON.stringify(aiResult.safety),
        provider: aiResult.provider,
        model: aiResult.model,
        tokenUsage: aiResult.usage ?? null,
      },
      include: { attachments: true },
    });

    await prisma.aiConversation.update({ where: { id: conversation.id }, data: { updatedAt: new Date() } });

    const userFull = await prisma.aiMessage.findFirst({
      where: { id: userMessage.id },
      include: { attachments: true },
    });

    ok(res, {
      conversation: serializeConversation(conversation, aiResult.content.slice(0, 120)),
      userMessage: serializeMessage(userFull!),
      assistantMessage: serializeMessage(assistantMessage),
    }, { provider: aiProvider.name, demoMode: isDemoMode });
  }),
);

aiRouter.post(
  '/prescription/explain',
  requireAuth,
  asHandler(async (req, res) => {
    const input = parseOrThrow(explainPrescriptionSchema, req.body);
    const buffer = Buffer.from(input.dataBase64, 'base64');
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
        kind: 'PRESCRIPTION',
        fileName: input.fileName,
        mimeType: input.mimeType,
        sizeBytes: saved.sizeBytes,
        storageKey: saved.key,
      },
    });

    const draft = await aiProvider.extractPrescription(input.dataBase64, input.mimeType);

    const extraction = await prisma.prescriptionExtraction.create({
      data: {
        documentId: document.id,
        rawText: draft.rawText,
        medicinesJson: JSON.stringify(draft.medicines),
        doctorInstructions: draft.doctorInstructions,
        ocrProvider: draft.ocrProvider,
        confidence: draft.confidence,
      },
    });

    await audit({ action: 'ai.prescription.extract', entity: 'MedicalDocument', entityId: document.id, actorUserId: req.user!.id, actorRole: req.user!.role, req });

    const response: PrescriptionExtraction & { document: MedicalDocument } = {
      id: extraction.id,
      documentId: extraction.documentId,
      rawText: extraction.rawText,
      medicines: draft.medicines,
      doctorInstructions: extraction.doctorInstructions,
      ocrProvider: extraction.ocrProvider,
      confidence: extraction.confidence,
      notice: draft.notice ?? null,
      isDemo: isDemoMode,
      createdAt: extraction.createdAt.toISOString(),
      document: {
        id: document.id,
        userId: document.userId,
        kind: document.kind as MedicalDocument['kind'],
        fileName: document.fileName,
        mimeType: document.mimeType,
        sizeBytes: document.sizeBytes,
        url: `/api/v1/documents/${encodeURIComponent(document.storageKey)}`,
        createdAt: document.createdAt.toISOString(),
      },
    };

    ok(res, response, {
      disclaimer:
        'Extracted prescription details are AI/OCR generated and may be incomplete or incorrect. Always verify with the prescribing doctor or pharmacist before taking any medicine.',
    });
  }),
);

aiRouter.post(
  '/medicine/explain',
  requireAuth,
  asHandler(async (req, res) => {
    const input = parseOrThrow(explainMedicineSchema, req.body);
    const cacheKey = input.query.trim().toLowerCase();

    if (!input.imageBase64) {
      const cached = await prisma.medicineCache.findUnique({ where: { queryKey: cacheKey } });
      if (cached && cached.expiresAt.getTime() > Date.now()) {
        ok(res, JSON.parse(cached.payloadJson) as MedicineInfo, { cached: true });
        return;
      }
    }

    const info = await aiProvider.explainMedicine(input.query, input.imageBase64, input.imageMimeType);

    if (info.confidence > 0.5 && info.source !== 'unavailable') {
      await prisma.medicineCache.upsert({
        where: { queryKey: cacheKey },
        create: {
          queryKey: cacheKey,
          payloadJson: JSON.stringify(info),
          provider: info.source,
          expiresAt: new Date(Date.now() + 7 * 864e5),
        },
        update: {
          payloadJson: JSON.stringify(info),
          provider: info.source,
          expiresAt: new Date(Date.now() + 7 * 864e5),
        },
      });
    }

    await audit({ action: 'ai.medicine.explain', entity: 'MedicineInfo', entityId: cacheKey, actorUserId: req.user!.id, actorRole: req.user!.role, req });
    ok(res, info, {
      disclaimer:
        'Medicine information is for general education only and is not a prescription. Never start, stop or change a medicine without your doctor.',
      provider: aiProvider.name,
    });
  }),
);

aiRouter.get(
  '/capabilities',
  asHandler(async (_req, res) => {
    ok(res, {
      provider: aiProvider.name,
      configured: aiProvider.configured && aiProvider.name !== 'mock',
      supportsVision: aiProvider.name !== 'mock',
      supportsOcr: aiProvider.name !== 'mock',
      suggestedQuestions: [
        'What are common symptoms of seasonal flu?',
        'Explain my prescription in simple language',
        'What should I know about diabetes management?',
        'How can I prepare for a doctor consultation?',
        'What are warning signs I should not ignore?',
      ],
      demoMode: isDemoMode,
      aiModel: env.aiModel,
      disclaimer: buildSafetyMeta('').disclaimer,
    });
  }),
);
