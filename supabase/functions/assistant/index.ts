// TaréParts AI assistant (D-055). A Supabase Edge Function.
//
// The app sends the chat so far; this function asks Claude, which can search TaréParts
// listings (public data only, through the same search the app uses), and returns a short
// answer plus any listings it found. Contact details are never read here.
//
// Secrets (Supabase > Edge Functions > Secrets; never in code or chat):
//   ANTHROPIC_API_KEY       required. From platform.claude.com > API keys.
//   ASSISTANT_MODEL         optional. Default claude-haiku-5-5 (owner choice, D-056). claude-opus-5-6 is smarter but about 40x the price.
//   ASSISTANT_PER_VISITOR   optional. Questions per visitor per day (default 30).
//   ASSISTANT_DAILY         optional. Questions per day for everyone together (default 300).
// SUPABASE_URL and SUPABASE_SECRET_KEYS (or the legacy SUPABASE_SERVICE_ROLE_KEY) are provided by Supabase automatically.
//
// Deploy: Supabase > Edge Functions > Deploy a new function > Via editor, name "assistant",
// paste this file, and turn OFF "Enforce JWT verification" (visitors who are not logged in
// use it too; the daily limits in sql/013 protect the cost instead).

import Anthropic from "npm:@anthropic-ai/sdk@1.25.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "https://mypfvwjsqrsiqcgqvrvc.supabase.co";
const PUBLISHABLE_KEY = "sb_publishable_1eqrpiqD0bRUAPtOQxxM5w_bgbdy_7z"; // public, same as in the app
// Server key for the limit and alert functions. Newer projects get SUPABASE_SECRET_KEYS (a JSON
// list of sb_secret_ keys); older ones get the legacy SUPABASE_SERVICE_ROLE_KEY. Use whichever exists.
function serverKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}") as Record<string, string>;
    const k = keys["default"] ?? Object.values(keys)[0];
    if (k) return k;
  } catch { /* fall through */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}
const SERVICE_KEY = serverKey();
const MODEL = Deno.env.get("ASSISTANT_MODEL") ?? "claude-haiku-5-5";
const PER_VISITOR = Number(Deno.env.get("ASSISTANT_PER_VISITOR") ?? "30");
const DAILY = Number(Deno.env.get("ASSISTANT_DAILY") ?? "300");
const ALLOWED_ORIGINS = ["https://tareparts.com", "https://www.tareparts.com"];

// Server-side refusal fallbacks exist for the Opus, Sonnet and Fable families, not Haiku.
const USE_FALLBACKS = /^claude-(opus|sonnet|fable)-/.test(MODEL);

const CATEGORIES = [
  "two_wheeler", "three_wheeler", "four_wheeler", "truck",
  "ev_two_wheeler", "ev_three_wheeler", "ev_four_wheeler", "ev_truck",
];

const SYSTEM = `You are the TaréParts assistant. TaréParts is a Nigerian marketplace (prices in Naira, ₦) where people find vehicle spare parts sellers ("Merchants") and mechanics ("Engineers") for bikes, keke (tricycles), cars and trucks, petrol or electric. The pilot is in Mowe and Redemption Camp, Ogun State.

How you help:
- When someone wants a part or a repair, call search_listings before answering. Never invent listings, prices, shops or stock. If nothing matches, say so and suggest a broader search or checking back later.
- Mention at most 3 results by title, price and place. The app shows the full results as cards under your answer, so do not list every field.
- Never give phone numbers, WhatsApp numbers or addresses. Tell people to open the listing and log in to see contacts.
- General car, bike or keke advice is fine in a sentence or two, but for anything risky (brakes, steering, fuel leaks, electrics on EVs) say to have an Engineer check it.
- App help: Order button on a listing sends a request to the seller. After the seller accepts, the customer gets a 4-digit handover code and gives it to the rider ONLY when the item is in their hands. Pay only to the account shown on the accepted order ("Pay only to"), with the order number as the reference. Cash to riders is only for small orders. Sellers sign up as a Service provider and can get a Verified shop badge by sending a live shop photo from the dashboard. Support email: support@tareparts.com.
- Safety: never pay before seeing the "Pay only to" account on an accepted order; inspect parts before paying; report suspicious listings with the Report button.

Style: friendly, plain English, short (under 80 words unless a list is needed). Plain text only: the chat cannot show Markdown, so never use ** or # (use simple numbered lines for steps). If the person writes in Nigerian Pidgin, Yoruba, Igbo or Hausa, reply in simple English with a friendly touch of their style. Stay on vehicles, parts, repairs and using TaréParts; politely decline anything else.`;

const TOOLS: Anthropic.Tool[] = [{
  name: "search_listings",
  description: "Search active TaréParts listings (spare parts and repair services). Returns up to 6 matches with id, title, price in Naira, type, vehicle category, place, provider name, Verified shop flag and rating. Use short keyword queries such as 'brake pads corolla' or 'keke engine'.",
  input_schema: {
    type: "object",
    properties: {
      query: { type: "string", description: "Keywords, for example 'corolla brake pads'." },
      vehicle: { type: "string", enum: CATEGORIES, description: "Optional vehicle category. three_wheeler means keke." },
      type: { type: "string", enum: ["part", "repair"], description: "Optional: part for spare parts, repair for mechanics." },
      state: { type: "string", description: "Optional Nigerian state name, for example 'Ogun' or 'Lagos'." },
    },
    required: ["query"],
    additionalProperties: false,
  },
  strict: true,
}];

const client = new Anthropic(); // reads ANTHROPIC_API_KEY

function cors(origin: string | null): Record<string, string> {
  const allow = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function json(body: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });
}

async function visitorId(req: Request): Promise<string> {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("cf-connecting-ip") || "unknown";
  const day = new Date().toISOString().slice(0, 10); // a new scrambled id every day
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("tareparts|" + day + "|" + ip));
  return Array.from(new Uint8Array(bytes)).slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function takeQuota(who: string): Promise<boolean> {
  if (!SERVICE_KEY) return false; // fail closed: no limit check, no AI
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/ai_take_quota`, {
    method: "POST",
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_who: who, p_per_key: PER_VISITOR, p_daily: DAILY }),
  });
  if (!r.ok) return false;
  return (await r.json()) === true;
}

// Tell the database when Claude refuses because of credit or the key (sql/014), or that a
// question worked again. The uptime check emails the owner; Admin shows a red box.
async function reportAi(problem: "credit" | "key" | null): Promise<void> {
  if (!SERVICE_KEY) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/rpc/ai_report`, {
      method: "POST",
      headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_problem: problem }),
    });
  } catch { /* the alert is a helper; never break the answer for it */ }
}

function accountProblem(e: unknown): "credit" | "key" | null {
  if (!(e instanceof Anthropic.APIError)) return null;
  if (e.status === 401 || e.status === 403) return "key";
  if (e.status === 402 || (e.status === 400 && /credit balance|billing/i.test(String(e.message)))) return "credit";
  return null;
}

type Listing = Record<string, unknown>;

async function searchListings(input: { query?: string; vehicle?: string; type?: string; state?: string }): Promise<Listing[]> {
  const body: Record<string, unknown> = { p_q: String(input.query ?? "").slice(0, 80), p_limit: 6 };
  if (input.vehicle && CATEGORIES.includes(input.vehicle)) body.p_categories = [input.vehicle];
  if (input.type === "part" || input.type === "repair") body.p_types = [input.type];
  if (input.state) body.p_state = String(input.state).slice(0, 40);
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/search_listings`, {
    method: "POST",
    headers: { apikey: PUBLISHABLE_KEY, Authorization: `Bearer ${PUBLISHABLE_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`search failed (${r.status})`);
  const rows = (await r.json()) as Listing[];
  return Array.isArray(rows) ? rows : [];
}

// What Claude sees: short, no description walls, no contact details (search never returns them).
const brief = (l: Listing) => ({
  id: l.id, title: l.title, price: l.price, type: l.type, vehicle: l.vehicle_category,
  place: [l.place, l.lga, l.state].filter(Boolean).join(", ") || l.city,
  provider: l.provider_name, verified_shop: !!l.provider_verified,
  rating: l.provider_reviews ? `${Number(l.provider_rating).toFixed(1)} from ${l.provider_reviews}` : null,
});

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "method" }, 405, origin);
  if (!Deno.env.get("ANTHROPIC_API_KEY")) return json({ fallback: true, error: "not_configured" }, 503, origin);

  // The chat so far: at most 8 turns of at most 600 characters, ending with the visitor
  let chat: { role: string; text: string }[] = [];
  try { chat = (await req.json()).messages ?? []; } catch { return json({ error: "bad_request" }, 400, origin); }
  const messages: Anthropic.MessageParam[] = chat
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.text === "string" && m.text.trim())
    .slice(-8)
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.text.trim().slice(0, 600) }));
  while (messages.length && messages[0].role !== "user") messages.shift();
  if (!messages.length || messages[messages.length - 1].role !== "user") return json({ error: "bad_request" }, 400, origin);

  if (!(await takeQuota(await visitorId(req)))) return json({ fallback: true, error: "limit" }, 429, origin);

  const found = new Map<string, Listing>();
  try {
    for (let step = 0; step < 3; step++) {
      const response = await client.beta.messages.create({
        model: MODEL,
        max_tokens: 2000,
        system: SYSTEM,
        tools: TOOLS,
        messages,
        output_config: { effort: "low" },
        ...(USE_FALLBACKS ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } : {}),
      } as Anthropic.Beta.Messages.MessageCreateParamsNonStreaming);

      if (response.stop_reason === "tool_use") {
        messages.push({ role: "assistant", content: response.content as Anthropic.ContentBlockParam[] });
        const results: Anthropic.ToolResultBlockParam[] = [];
        for (const block of response.content) {
          if (block.type !== "tool_use") continue;
          try {
            const rows = await searchListings(block.input as Record<string, string>);
            rows.forEach((r) => found.set(String(r.id), r));
            results.push({ type: "tool_result", tool_use_id: block.id, content: JSON.stringify({ results: rows.map(brief) }) });
          } catch (e) {
            results.push({ type: "tool_result", tool_use_id: block.id, content: String((e as Error).message), is_error: true });
          }
        }
        messages.push({ role: "user", content: results });
        continue;
      }

      if (response.stop_reason === "refusal") {
        return json({ reply: "Sorry, I can't help with that. I can help you find parts, mechanics, or use TaréParts.", listings: [] }, 200, origin);
      }

      const text = response.content
        .filter((b): b is Anthropic.Beta.Messages.BetaTextBlock => b.type === "text")
        .map((b) => b.text).join("\n").trim();
      if (!text) break;
      await reportAi(null);
      return json({ reply: text, listings: [...found.values()].slice(0, 6) }, 200, origin);
    }
    return json({ fallback: true, error: "no_answer" }, 502, origin);
  } catch (e) {
    console.error("assistant error", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : String(e));
    const problem = accountProblem(e);
    if (problem) await reportAi(problem);
    return json({ fallback: true, error: "ai_error" }, 502, origin);
  }
});
