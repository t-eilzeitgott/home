// Contact form of talfahrt.dev: checks the entry, limits senders and mails it through Resend.
// Messages are not stored. home.contact_hits only holds a keyed hash of the sender's IP for 24 hours.
// Deploy without JWT verification: the form is public.
import postgres from 'npm:postgres@3.4.5';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 1, idle_timeout: 20 });
const KEY = Deno.env.get('RESEND_API_KEY') ?? '';
const ORIGIN = 'https://talfahrt.dev';
const TO = 'hallo@talfahrt.dev';
const PER_HOUR = 3;
const PER_DAY = 8;
const ALL_PER_DAY = 50; // the Resend quota is shared with the slicer login codes

const TOPICS: Record<string, { label: string; email: boolean; who: boolean }> = {
  feedback: { label: 'Feedback', email: false, who: false },
  coop: { label: 'Kooperation', email: true, who: true },
  project: { label: 'Projekt', email: true, who: true },
  other: { label: 'Sonstiges', email: true, who: false },
};

const headers = {
  'Access-Control-Allow-Origin': ORIGIN,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type',
  'Access-Control-Max-Age': '86400',
  Vary: 'Origin',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } });

const line = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ').trim().slice(0, max) : '');
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

async function senderHash(req: Request) {
  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(Deno.env.get('SUPABASE_DB_URL')!), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(`contact:${ip}`)));
  return Array.from(sig.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST') return json({ ok: false, why: 'method' }, 405);
  if (req.headers.get('origin') !== ORIGIN) return json({ ok: false, why: 'origin' }, 403);

  let b: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 20000) return json({ ok: false, why: 'body' }, 413);
    b = JSON.parse(raw);
    if (!b || typeof b !== 'object') throw new Error();
  } catch {
    return json({ ok: false, why: 'body' }, 400);
  }

  // bots get a success, so they do not try again
  if (line(b.website, 200) || !(Number(b.ms) >= 2500)) return json({ ok: true });

  const topic = Object.hasOwn(TOPICS, String(b.topic)) ? TOPICS[String(b.topic)] : null;
  const message = typeof b.message === 'string' ? b.message.replace(/\r\n?/g, '\n').trim().slice(0, 4000) : '';
  const email = line(b.email, 254);
  const who = line(b.who, 120);
  const link = line(b.link, 300);
  const app = line(b.app, 40);
  const lang = b.lang === 'en' ? 'en' : 'de';
  if (!topic) return json({ ok: false, why: 'topic' }, 400);
  if (message.replace(/\s+/g, ' ').length < 20) return json({ ok: false, why: 'message' }, 400);
  if ((topic.email || email) && !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;".]{2,}$/.test(email)) return json({ ok: false, why: 'email' }, 400);
  if (topic.who && !who) return json({ ok: false, why: 'who' }, 400);
  if (!KEY) {
    console.log('contact: RESEND_API_KEY is not set');
    return json({ ok: false, why: 'mail' }, 502);
  }

  try {
    const sender = await senderHash(req);
    await sql`delete from home.contact_hits where at < now() - interval '24 hours'`;
    const [n] = await sql`select count(*)::int as total,
      count(*) filter (where sender = ${sender})::int as day,
      count(*) filter (where sender = ${sender} and at > now() - interval '1 hour')::int as hour
      from home.contact_hits`;
    if (n.hour >= PER_HOUR || n.day >= PER_DAY || n.total >= ALL_PER_DAY) return json({ ok: false, why: 'limit' }, 429);
    const [hit] = await sql`insert into home.contact_hits (sender) values (${sender}) returning id`;

    const rows = [['Anliegen', topic.label], ['App', app], ['Von', who], ['E-Mail', email || 'keine angegeben'], ['Link', link], ['Sprache', lang]].filter(([, v]) => v);
    const flat = message.replace(/\s+/g, ' ');
    const subject = `[${topic.label}] ${[app || who, flat.length > 60 ? `${flat.slice(0, 60)}…` : flat].filter(Boolean).join(': ')}`;
    const text = `${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${message}\n`;
    const html = `<!doctype html><html><body style="margin:0;padding:24px;font:16px/1.5 -apple-system,'Segoe UI',Roboto,Arial,sans-serif">
<table cellpadding="0" cellspacing="0">${rows.map(([k, v]) => `<tr><td style="padding:2px 16px 2px 0;color:#777">${k}</td><td style="padding:2px 0">${esc(v)}</td></tr>`).join('')}</table>
<p style="margin:20px 0 0;padding:16px;border-left:3px solid #9cb82a;white-space:pre-wrap">${esc(message)}</p></body></html>`;

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'talfahrt Kontakt <kontakt@talfahrt.dev>', to: [TO], ...(email ? { reply_to: email } : {}), subject, text, html }),
    });
    if (!res.ok) {
      console.log('contact: resend', res.status);
      await sql`delete from home.contact_hits where id = ${hit.id}`;
      return json({ ok: false, why: 'mail' }, 502);
    }
    return json({ ok: true });
  } catch (e) {
    console.log('contact', (e as { code?: string })?.code ?? 'error');
    return json({ ok: false, why: 'error' }, 500);
  }
});
