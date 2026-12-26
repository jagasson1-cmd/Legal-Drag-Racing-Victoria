// Sends one encrypted web push message: RFC 8291 (encryption) and RFC 8292 (proving who sent it). Built on the platform's own
// cryptography so that no outside package ever handles the key. Tested against the worked example in RFC 8291.
const text = new TextEncoder();
export const toB64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const fromB64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const join = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};

// The only places a message can ever be sent: the browser makers' own delivery services.
const hosts = [/^fcm\.googleapis\.com$/, /^([a-z0-9-]+\.)*push\.apple\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^([a-z0-9-]+\.)+notify\.windows\.com$/];
export function allowedEndpoint(value) {
  if (typeof value !== "string" || value.length > 800) return null;
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.href !== value || url.protocol !== "https:" || url.port || url.username || url.password || url.hash) return null;
  return hosts.some((h) => h.test(url.hostname)) ? url : null;
}

// A new sending key, as text for the vault.
export async function makeKey() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  return JSON.stringify(await crypto.subtle.exportKey("jwk", pair.privateKey));
}
// The half of it the phone needs. It can check messages with this but can't send any.
export function publicKey(stored) {
  const { x, y } = JSON.parse(stored);
  return toB64(join(Uint8Array.of(4), fromB64(x), fromB64(y)));
}

async function hkdf(salt, secret, info, length) {
  const key = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, length * 8));
}

// `fixed` is only for the test: a real message always gets its own salt and key pair.
export async function encrypt(message, p256dh, auth, fixed = null) {
  const theirs = fromB64(p256dh), ecdh = { name: "ECDH", namedCurve: "P-256" };
  const pair = fixed ? fixed.pair : await crypto.subtle.generateKey(ecdh, true, ["deriveBits"]);
  const salt = fixed ? fixed.salt : crypto.getRandomValues(new Uint8Array(16));
  const ours = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", theirs, ecdh, false, []) }, pair.privateKey, 256));
  const secret = await hkdf(fromB64(auth), shared, join(text.encode("WebPush: info\0"), theirs, ours), 32);
  const key = await crypto.subtle.importKey("raw", await hkdf(salt, secret, text.encode("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["encrypt"]);
  const nonce = await hkdf(salt, secret, text.encode("Content-Encoding: nonce\0"), 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, join(text.encode(message), Uint8Array.of(2))));
  return join(salt, Uint8Array.of(0, 0, 16, 0, ours.length), ours, body);
}

export async function authorization(endpoint, stored, subject, now = Date.now()) {
  const part = (o) => toB64(text.encode(JSON.stringify(o)));
  const claim = `${part({ typ: "JWT", alg: "ES256" })}.${part({ aud: endpoint.origin, exp: Math.floor(now / 1000) + 3600, sub: subject })}`;
  const { kty, crv, x, y, d } = JSON.parse(stored);
  const key = await crypto.subtle.importKey("jwk", { kty, crv, x, y, d }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, text.encode(claim));
  return `vapid t=${claim}.${toB64(signature)}, k=${publicKey(stored)}`;
}

// Returns "sent", "gone" (that phone has turned messages off, so forget it) or "failed".
export async function send(device, message, stored, subject, post = fetch) {
  const endpoint = allowedEndpoint(device.endpoint);
  if (!endpoint) return "gone";
  const res = await post(endpoint.href, {
    method: "POST",
    redirect: "manual",
    signal: AbortSignal.timeout(10_000),
    headers: {
      "Authorization": await authorization(endpoint, stored, subject),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      "TTL": "14400",
      "Urgency": "normal",
    },
    body: await encrypt(message, device.p256dh, device.auth),
  });
  await res.body?.cancel();
  return res.status >= 200 && res.status < 300 ? "sent" : res.status === 404 || res.status === 410 ? "gone" : "failed";
}
