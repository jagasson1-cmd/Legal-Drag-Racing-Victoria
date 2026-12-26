// Paddock news for Street to Strip. Separate from qmb-api-v2, which it does not change.
// Callers prove who they are with the same recovery code as qmb-api-v2, so the platform JWT check is off here too.
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function accountId(recoveryCode: unknown): Promise<string | null> {
  const match = /^QMB-([A-F0-9]{8})-([A-F0-9]{32})$/.exec(
    String(recoveryCode ?? "").trim().toUpperCase(),
  );
  if (!match) return null;
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(match[2]),
  );
  const hash = Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  const { data, error } = await db
    .from("qmb_accounts")
    .select("id")
    .eq("public_id", match[1])
    .eq("secret_hash", hash)
    .maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}

function inRange(value: unknown, min: number, max: number) {
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

function cleanText(value: unknown, fallback: string) {
  const text = String(value ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 30);
  return text.length >= 2 ? text : fallback;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "POST required." }, 405);
  try {
    const payload = (await request.json()) as Record<string, unknown>;
    const id = await accountId(payload.recoveryCode);
    if (!id) return json({ error: "That recovery code is not valid." }, 401);

    if (payload.action === "news") {
      const { data, error } = await db.rpc("qmb_paddock_news", { p_account: id });
      if (error) throw error;
      return json({ news: data ?? [] });
    }

    if (payload.action === "recordRace") {
      const race = (payload.race ?? {}) as Record<string, unknown>;
      const et = inRange(race.et, 5, 40);
      const trap = inRange(race.trap, 40, 500);
      const power = inRange(race.power, 30, 4000);
      if (et === null || trap === null || power === null) {
        return json({ error: "Race result is outside valid limits." }, 400);
      }
      const eventId = String(race.eventId ?? "");
      const { error } = await db.from("qmb_race_results").insert({
        account_id: id,
        car_name: cleanText(race.carName, "Unknown car"),
        elapsed_time: et,
        trap_speed: trap,
        power: Math.round(power),
        won: Boolean(race.won),
        event_id: /^[a-z0-9_]{2,40}$/.test(eventId) ? eventId : null,
      });
      if (error) throw error;
      return json({ recorded: true }, 201);
    }
    return json({ error: "Unknown action." }, 400);
  } catch (error) {
    console.error(error);
    return json({ error: "The paddock is not answering right now." }, 500);
  }
});
