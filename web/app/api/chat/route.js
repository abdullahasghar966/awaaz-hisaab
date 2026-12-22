import { NextResponse } from 'next/server';
import { z } from 'zod';
import { backendJson } from '@/lib/backend';
import { clientIp, rateLimit } from '@/lib/rateLimit';

// Only these two fields are accepted (.strict() rejects anything else, e.g. "messageId" or "audioPath"),
// and only these are forwarded: the client can no longer set backend-only fields (mass assignment).
const ChatBody = z.object({
  from: z.string().regex(/^92\d{10}$/, 'Pakistani mobile number in the form 923XXXXXXXXX'),
  text: z.string().trim().min(1, 'Message is empty').max(500, 'Message is longer than 500 characters'),
}).strict();

export async function POST(request) {
  const rl = rateLimit(`chat:${clientIp(request)}`, { limit: 30, windowMs: 60_000 });
  if (!rl.ok) return NextResponse.json({ error: 'Too many messages. Slow down.' }, { status: 429, headers: { 'Retry-After': String(rl.retryAfter) } });

  const json = await request.json().catch(() => null);
  if (json === null) return NextResponse.json({ error: 'Body must be JSON' }, { status: 400 });
  const parsed = ChatBody.safeParse(json);
  if (!parsed.success) {
    // Field-level messages only; no stack traces or backend details.
    const issues = parsed.error.issues.map((i) => ({ field: i.path.join('.') || '(body)', message: i.message }));
    return NextResponse.json({ error: 'Invalid input', issues }, { status: 400 });
  }
  const { from, text } = parsed.data;
  const r = await backendJson('/dev/simulate', { method: 'POST', body: { from, text } });
  if (!r.ok) return NextResponse.json({ error: 'The assistant could not process this message' }, { status: 502 });
  // Only what the chat UI shows.
  return NextResponse.json({
    intent: r.data.intent,
    replies: (r.data.replies ?? []).map((x) => ({ key: x.key, text: x.text })),
  });
}
