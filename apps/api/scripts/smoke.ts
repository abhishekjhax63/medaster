const baseUrl = (process.env.API_SMOKE_BASE_URL ?? 'http://localhost:4000').replace(/\/$/, '');

async function check(path: string, expectedStatus: number) {
  const response = await fetch(`${baseUrl}${path}`);
  if (response.status !== expectedStatus) {
    throw new Error(`${path}: expected HTTP ${expectedStatus}, received ${response.status}`);
  }
  return response;
}

async function main() {
  const root = await check('/', 200);
  const rootBody = (await root.json()) as { data?: { name?: string } };
  if (rootBody.data?.name !== 'MEDASTER API') throw new Error('API root identity check failed');

  const health = await check('/api/v1/platform/health', 200);
  const healthBody = (await health.json()) as { data?: { status?: string } };
  if (healthBody.data?.status !== 'healthy') throw new Error('Health probe did not report healthy');

  const platform = await check('/api/v1/platform/status', 200);
  const platformBody = (await platform.json()) as {
    ok?: boolean;
    data?: { integrations?: Record<string, string> };
  };
  if (!platformBody.ok || !platformBody.data?.integrations) {
    throw new Error('Platform status payload is missing integration details');
  }

  await check('/api/v1/locations/reverse?lat=91&lng=0', 422);
  console.info(`MEDASTER API smoke checks passed at ${baseUrl}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
