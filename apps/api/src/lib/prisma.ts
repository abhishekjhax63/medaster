import { PrismaClient } from '@prisma/client';
import { env } from '../env.js';

/**
 * Single PrismaClient instance. On serverless/edge the global cache prevents
 * connection exhaustion during hot reloads.
 */
const globalForPrisma = globalThis as unknown as { __medaPrisma?: PrismaClient };

export const prisma =
  globalForPrisma.__medaPrisma ??
  new PrismaClient({
    log: env.isProduction ? ['error'] : ['warn', 'error'],
  });

if (!env.isProduction) globalForPrisma.__medaPrisma = prisma;

export async function disconnectPrisma() {
  await prisma.$disconnect();
}
