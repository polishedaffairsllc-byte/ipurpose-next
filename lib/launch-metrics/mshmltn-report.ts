import 'server-only';
import { z } from 'zod';

const RELAY_URL = 'https://mshmltn.com/api/website-report-relay';
export const msHmltnReportInput = z.object({
  period: z.enum(['today', 'this_week']).optional()
    .describe('Today or the current Monday-through-today week in Eastern Time.'),
  days: z.union([z.literal(1), z.literal(7), z.literal(28), z.literal(90)]).optional()
    .describe('Rolling window ending yesterday in Eastern Time unless end is supplied. Defaults to 28.'),
  start: z.iso.date().optional().describe('Inclusive custom start date. Also supply end.'),
  end: z.iso.date().optional().describe('Inclusive end date for a custom or rolling window.'),
}).strict().refine(input => {
  if (input.period) return input.days === undefined && input.start === undefined && input.end === undefined;
  return !input.start || (input.days === undefined && !!input.end && input.start <= input.end);
}, { message: 'Use period, days with optional end, or start and end in chronological order.' });

async function getRelayToken() {
  const { getVercelOidcToken } = await import('@vercel/oidc');
  return getVercelOidcToken({ audience: RELAY_URL });
}

const siteSchema = z.object({
  name: z.literal('MsHmltn'),
  gaProperty: z.literal('563126708'),
  gaStreamId: z.literal('16290599251'),
  measurementId: z.literal('G-4DD5T4HGJ0'),
  searchProperty: z.literal('https://mshmltn.com/'),
});
const reportSchema = z.looseObject({
  site: siteSchema,
  ga4: z.object({ status: z.enum(['ok', 'error']) }),
  searchConsole: z.object({ status: z.enum(['ok', 'error']) }),
});

function unavailable() {
  return { isError: true, content: [{ type: 'text' as const, text: 'MsHmltn reporting is unavailable.' }] };
}

export async function getMsHmltnWebsiteReport(
  input: z.output<typeof msHmltnReportInput>, fetcher: typeof fetch = fetch, issueToken = getRelayToken,
) {
  try {
    const token = await issueToken();
    const response = await fetcher(RELAY_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(input.period || input.start ? input : { ...input, days: input.days ?? 28 }),
      cache: 'no-store', credentials: 'omit', redirect: 'error',
      signal: AbortSignal.timeout(47_000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 400) {
        return { isError: true, content: [{ type: 'text' as const, text: 'Choose a supported reporting period or valid inclusive dates through today in Eastern Time.' }] };
      }
      return unavailable();
    }

    const body = await response.text();
    if (body.includes(token)) return unavailable();
    const raw: Record<string, unknown> = JSON.parse(body);
    const parsed = reportSchema.safeParse(raw);
    if (!parsed.success || JSON.stringify(raw).includes(token)) return unavailable();
    return {
      isError: parsed.data.ga4.status === 'error' && parsed.data.searchConsole.status === 'error',
      content: [{ type: 'text' as const, text: JSON.stringify(raw) }],
      structuredContent: raw,
    };
  } catch {
    return unavailable();
  }
}
