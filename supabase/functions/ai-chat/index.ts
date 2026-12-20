// Stride AI tutor (Google Gemini). Runs on Supabase, so the Gemini key never reaches the phone.
// Deploy:  supabase functions deploy ai-chat
// Secrets: supabase secrets set GEMINI_API_KEY=your-key
//          optional: GEMINI_MODEL (default gemini-2.5-flash), AI_DAILY_LIMIT (default 15)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const LIMIT = Number(Deno.env.get('AI_DAILY_LIMIT') || 15);
const MODEL = Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash';
const SYSTEM =
  "You are Stride's JAMB study tutor for Nigerian students. Explain clearly and briefly, " +
  'with short steps and examples. Help with JAMB subjects, past-question strategy and study planning. ' +
  'If asked about something unrelated to studying, politely steer back to studying.';

type Msg = { role: 'user' | 'assistant'; content: string };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') || '' } },
  });

  const { data: { user } } = await sb.auth.getUser();
  if (!user) return json({ error: 'Please sign in again.' }, 401);

  const { data: access } = await sb.rpc('my_access');
  if (!access || !access.premium) return json({ error: 'The AI tutor is for Premium members.', code: 'not_premium' }, 403);

  let body: any;
  try { body = await req.json(); } catch (_) { return json({ error: 'Bad request.' }, 400); }
  const msgs: Msg[] = (Array.isArray(body?.messages) ? body.messages : []).slice(-12)
    .filter((m: any) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m: any) => ({ role: m.role, content: String(m.content).slice(0, 2000) }));
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return json({ error: 'Type a question first.' }, 400);

  // Counted on the server before the model is called. Refunded if the model fails.
  const { data: q, error: qErr } = await sb.rpc('ai_take_quota', { p_limit: LIMIT });
  if (qErr || !q || !q.ok) {
    return json({ error: `You have used your ${LIMIT} tutor messages for today. They reset at midnight Lagos time.`,
                  code: 'limit', remaining: 0 }, 429);
  }

  const refund = () => sb.rpc('ai_refund_quota').then(() => {}, () => {});
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': Deno.env.get('GEMINI_API_KEY') || '' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: msgs.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: { temperature: 0.6, maxOutputTokens: 2048 },
      }),
    });
    const j: any = await r.json();
    const reply = (j?.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || '').join('').trim();
    if (!r.ok || !reply) {
      await refund();
      return json({ error: 'The tutor could not answer that. Try rephrasing. Your message was not counted.', code: 'upstream' }, 502);
    }
    return json({ reply, remaining: q.remaining });
  } catch (_) {
    await refund();
    return json({ error: 'The tutor is busy right now. Your message was not counted. Try again.', code: 'upstream' }, 502);
  }
});
