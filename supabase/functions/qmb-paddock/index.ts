// Paddock news and grudge races for Street to Strip. Separate from qmb-api-v2, which it does not change.
// Callers prove who they are with the same recovery code as qmb-api-v2, so the platform JWT check is off here too.
import { createClient } from "npm:@supabase/supabase-js@2";
import { allowedEndpoint, makeKey, publicKey, send } from "./webpush.js";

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

// Grudge wins pay Respect, so they can't be raced without end. The day turns over at midnight in Melbourne.
const CALL_OUTS_A_DAY = 3;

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

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
// The only things one driver can say to another. The wording is in js/systems/grudges.js.
const lines = new Set(["too_easy", "faster_car", "good_race", "next_time", "my_clutch"]);

// Just what is needed to rebuild the car. The game checks every value again before using it.
const carFields = [
  "id", "trans", "upgradeStages", "issueNames", "basePower", "baseWeight", "baseGrip", "basePeak",
  "baseReliability", "tuneFresh", "tuneSignature", "tuneVariance", "dynoQuality", "efi",
];
function carSnapshot(value: unknown) {
  const car = value as Record<string, unknown> | null;
  if (!car || typeof car !== "object" || !/^[a-z0-9_]{2,40}$/.test(String(car.id ?? ""))) return null;
  const kept: Record<string, unknown> = {};
  for (const field of carFields) if (car[field] !== undefined) kept[field] = car[field];
  return JSON.stringify(kept).length <= 6000 ? kept : null;
}

// ---- Optional phone messages (tables and rules: supabase/migrations/*_qmb_push.sql) ----
// A phone is only ever sent one of these words. The wording is in sw.js, and no driver's name is included.
type Kind = "grudge" | "best" | "test";
const site = "https://jagasson1-cmd.github.io/Legal-Drag-Racing-Victoria/";

async function pushKey(): Promise<string> {
  const { data, error } = await db.rpc("qmb_push_key");
  if (error) throw error;
  if (data) return data;
  const made = await db.rpc("qmb_push_key", { p_new: await makeKey() });
  if (made.error) throw made.error;
  return made.data;
}

// What the game needs to offer phone messages, or nothing while they are off. The board never fails because of this.
async function phoneOffer(account: string) {
  try {
    const { data: mode, error } = await db.rpc("qmb_push_allowed", { p_account: account });
    if (error) throw error;
    return mode ? { key: publicKey(await pushKey()), test: mode === "test" } : null;
  } catch (error) {
    console.error(error);
    return null;
  }
}

// Never stops the race or grudge that caused it: a message that can't be sent is dropped, as the game itself will say the same thing.
async function message(account: string, kind: Kind): Promise<number> {
  try {
    const { data: devices, error } = await db.rpc("qmb_push_claim", { p_account: account, p_kind: kind });
    if (error) throw error;
    if (!devices?.length) return 0;
    const key = await pushKey();
    let sent = 0;
    for (const device of devices) {
      const result = await send(device, kind, key, site).catch(() => "failed");
      if (result === "sent") sent++;
      else if (result === "gone") await db.from("qmb_push_devices").delete().eq("endpoint", device.endpoint);
      else console.error("A phone message was not accepted.");
    }
    return sent;
  } catch (error) {
    console.error(error);
    return 0;
  }
}
async function messageBeaten(account: string, race: number) {
  const { data, error } = await db.rpc("qmb_push_beaten", { p_account: account, p_race: race });
  if (error) return console.error(error);
  for (const beaten of (data ?? []) as string[]) await message(beaten, "best");
}
// Messages kept overnight, for players whose morning it now is. Each still has to pass the same hours and one-a-day checks.
async function morning() {
  const { data, error } = await db.rpc("qmb_push_due");
  if (error) return console.error(error);
  for (const due of (data ?? []) as { account_id: string; kind: Kind }[]) await message(due.account_id, due.kind);
}
// A player who has opened the game has seen the news, so nothing needs to wait for them.
async function forgetHeld(account: string) {
  const { error } = await db.from("qmb_push_held").delete().eq("account_id", account);
  if (error) console.error(error);
}
// ---- Paddock stories (supabase/migrations/*_qmb_stories.sql) ----
// The feats the game reports itself. The rest are worked out here from races and grudges.
const told = /^(yangs_(invite|250|275|300|350)|avalon_(invite|3|4|5)|legend_(xyfalcongt|chargere49|toranaslr5000|r34gtr|r32gtr|toyota2000gt))$/;
const carId = (value: unknown) => /^[a-z0-9_]{2,40}$/.test(String(value ?? "")) ? String(value) : null;
// Like messages, a story that can't be read or written never gets in the way of anything else.
async function story(name: string, args: Record<string, unknown>) {
  const { data, error } = await db.rpc(name, args);
  if (error) console.error(error);
  return error ? null : data;
}

// Carries on after the player has had their answer.
function later(work: Promise<unknown>) {
  (globalThis as unknown as { EdgeRuntime: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime.waitUntil(work);
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "POST required." }, 405);
  try {
    const payload = (await request.json()) as Record<string, unknown>;
    // From the database's timer. It needs no secret: all it can ever do is send what is already due, once, and it says nothing back.
    if (payload.action === "morning") {
      later(morning());
      return json({ ok: true });
    }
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
      const { data: saved, error } = await db.from("qmb_race_results").insert({
        account_id: id,
        car_name: cleanText(race.carName, "Unknown car"),
        elapsed_time: et,
        trap_speed: trap,
        power: Math.round(power),
        won: Boolean(race.won),
        event_id: /^[a-z0-9_]{2,40}$/.test(eventId) ? eventId : null,
      }).select("id").single();
      if (error) throw error;
      later(messageBeaten(id, saved.id));
      later(story("qmb_story_race", { p_account: id, p_race: saved.id, p_car: carId(race.carId) }));
      return json({ recorded: true }, 201);
    }

    if (payload.action === "board") {
      const { data, error } = await db.rpc("qmb_paddock_board", { p_account: id });
      if (error) throw error;
      const phone = await phoneOffer(id);
      if (phone) later(forgetHeld(id));
      const stories = await story("qmb_paddock_stories", { p_account: id });
      return json({ ...data, ...(phone ? { phone } : {}), ...(stories?.length ? { stories } : {}) });
    }

    if (payload.action === "phoneOn") {
      const device = (payload.device ?? {}) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
      const p256dh = String(device.keys?.p256dh ?? "");
      const auth = String(device.keys?.auth ?? "");
      const grudge = payload.grudge === true;
      const best = payload.best === true;
      if (!allowedEndpoint(device.endpoint) || !/^[A-Za-z0-9_-]{87}$/.test(p256dh) || !/^[A-Za-z0-9_-]{22}$/.test(auth) || !(grudge || best)) {
        return json({ error: "This phone can't be set up for messages." }, 400);
      }
      const { data, error } = await db.rpc("qmb_push_on", {
        p_account: id, p_endpoint: device.endpoint, p_p256dh: p256dh, p_auth: auth, p_grudge: grudge, p_best: best, p_zone: typeof payload.zone === "string" ? payload.zone.slice(0, 40) : null,
      });
      if (error) throw error;
      return data ? json({ on: true }) : json({ error: "Phone messages are not available yet." }, 403);
    }

    if (payload.action === "story") {
      const code = String(payload.code ?? "");
      if (!told.test(code)) return json({ error: "Unknown story." }, 400);
      const { error } = await db.from("qmb_stories").insert({ account_id: id, code, car_id: carId(payload.carId) });
      if (error && error.code !== "23505") throw error;
      return json({ told: true });
    }

    if (payload.action === "phoneOff") {
      const { error } = await db.from("qmb_push_devices").delete().eq("account_id", id).eq("endpoint", String(payload.endpoint ?? ""));
      if (error) throw error;
      return json({ off: true });
    }

    // Only does anything for the people testing, before this is switched on for everyone.
    if (payload.action === "phoneTest") return json({ sent: await message(id, "test") });

    if (payload.action === "ladder") {
      const { data, error } = await db.rpc("qmb_paddock_ladder", { p_account: id });
      if (error) throw error;
      return json({ ladder: data ?? [] });
    }

    if (payload.action === "boards") {
      const { data, error } = await db.rpc("qmb_paddock_boards", { p_account: id });
      if (error) throw error;
      return json({ boards: data ?? [] });
    }

    if (payload.action === "callOut") {
      const rivalId = String(payload.rivalId ?? "");
      if (!uuid.test(rivalId) || rivalId === id) return json({ error: "Pick another driver." }, 400);
      const { data: save, error: saveError } = await db
        .from("qmb_game_saves")
        .select("car:state_json->car")
        .eq("account_id", rivalId)
        .maybeSingle();
      if (saveError) throw saveError;
      const car = carSnapshot(save?.car);
      if (!car) return json({ error: "They have no car to race right now." }, 404);
      const old = new Date(Date.now() - 14 * 86_400_000).toISOString();
      const { error: expireError } = await db
        .from("qmb_grudges")
        .update({ status: "expired" })
        .eq("challenger_id", id)
        .eq("status", "open")
        .lt("created_at", old);
      if (expireError) throw expireError;
      const { count, error: countError } = await db
        .from("qmb_grudges")
        .select("id", { count: "exact", head: true })
        .eq("challenger_id", id)
        .eq("status", "open");
      if (countError) throw countError;
      if ((count ?? 0) >= 5) return json({ error: "Settle the grudges you already have first." }, 409);
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Melbourne" }).format(new Date());
      const { count: calledToday, error: todayError } = await db
        .from("qmb_grudges")
        .select("id", { count: "exact", head: true })
        .eq("challenger_id", id)
        .eq("called_on", today);
      if (todayError) throw todayError;
      if ((calledToday ?? 0) >= CALL_OUTS_A_DAY) return json({ error: "Three call-outs a day. Try tomorrow." }, 409);
      const { error } = await db
        .from("qmb_grudges")
        .insert({ challenger_id: id, rival_id: rivalId, rival_car: car });
      if (error?.code === "23505") return json({ error: "One call-out per driver a day." }, 409);
      if (error) throw error;
      const { data: board, error: boardError } = await db.rpc("qmb_paddock_board", { p_account: id });
      if (boardError) throw boardError;
      return json(board, 201);
    }

    // Safe to repeat: a grudge already settled stays as it was first reported.
    if (payload.action === "grudgeResult") {
      const grudgeId = String(payload.id ?? "");
      const result = String(payload.result ?? "");
      const rivalEt = inRange(payload.rivalEt, 5, 40);
      if (!uuid.test(grudgeId) || !["won", "lost", "tied"].includes(result) || rivalEt === null) {
        return json({ error: "That result is not valid." }, 400);
      }
      const eventId = String(payload.eventId ?? "");
      const { data: settled, error } = await db
        .from("qmb_grudges")
        .update({
          status: "done",
          result,
          challenger_et: payload.et == null ? null : inRange(payload.et, 5, 40),
          rival_et: rivalEt,
          margin: payload.margin == null ? null : inRange(payload.margin, 0, 40),
          event_id: /^[a-z0-9_]{2,40}$/.test(eventId) ? eventId : null,
          ran_at: new Date().toISOString(),
        })
        .eq("id", grudgeId)
        .eq("challenger_id", id)
        .eq("status", "open")
        .select("rival_id");
      if (error) throw error;
      if (settled?.length) {
        later(message(settled[0].rival_id, "grudge"));
        if (result === "won") later(story("qmb_story_grudge", { p_account: id }));
      }
      return json({ settled: true });
    }

    if (payload.action === "grudgeLine") {
      const line = String(payload.line ?? "");
      if (!uuid.test(String(payload.id ?? "")) || !lines.has(line)) return json({ error: "Unknown line." }, 400);
      const { error } = await db
        .from("qmb_grudges")
        .update({ line })
        .eq("id", String(payload.id))
        .eq("challenger_id", id)
        .eq("status", "done")
        .is("line", null);
      if (error) throw error;
      return json({ sent: true });
    }

    if (payload.action === "grudgeSeen") {
      if (!uuid.test(String(payload.id ?? ""))) return json({ error: "Unknown grudge." }, 400);
      const { error } = await db
        .from("qmb_grudges")
        .update({ seen_by_rival: true })
        .eq("id", String(payload.id))
        .eq("rival_id", id);
      if (error) throw error;
      return json({ seen: true });
    }
    return json({ error: "Unknown action." }, 400);
  } catch (error) {
    console.error(error);
    return json({ error: "The paddock is not answering right now." }, 500);
  }
});
