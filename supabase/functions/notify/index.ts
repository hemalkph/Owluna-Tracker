// Sends Owluna notifications. pg_cron calls this every minute.
//   Notes that are due      -> Expo push to her phone.
//   New care requests       -> Web Push to his browser.
//   Care request responses  -> Quiet Expo push to her phone.
// Each run first claims rows with one UPDATE, so overlapping runs never send twice.
// If sending fails the claim is undone and the next run tries again.
// Payloads carry only the fixed copy below: never note text, request text or health data.

import { createClient } from "@supabase/supabase-js";
import { sendNotification, WebPushError } from "web-push";
import { timingSafeEqual } from "node:crypto";

const TITLE = "Owluna";
const NOTE_BODY = "A new note is waiting for you.";
const CARE_BODY = "You have a new care request.";
const CARE_ACK_BODY = "Your partner saw your care request.";
const CARE_RESOLVED_BODY = "Your partner responded to your care request.";
const EXPO_SEND_URL = "https://exp.host/--/api/v2/push/send";

const env = (name: string) => Deno.env.get(name) ?? "";

const db = createClient(env("SUPABASE_URL"), JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}").default, {
  auth: { persistSession: false },
});

Deno.serve(async (req) => {
  if (!authorised(req.headers.get("x-notify-secret"))) {
    return new Response("Unauthorized", { status: 401 });
  }
  const [notes, care, careResponses] = await Promise.allSettled([
    notifyNotes(),
    notifyCare(),
    notifyCareResponses(),
  ]);
  for (const r of [notes, care, careResponses]) {
    if (r.status === "rejected") console.error("notify failed:", r.reason);
  }
  const count = (r: PromiseSettledResult<number>) => (r.status === "fulfilled" ? r.value : null);
  const anyFailed = notes.status === "rejected" || care.status === "rejected" || careResponses.status === "rejected";
  return Response.json(
    { notes: count(notes), care: count(care), careResponses: count(careResponses) },
    { status: anyFailed ? 500 : 200 },
  );
});

function authorised(given: string | null) {
  const expected = new TextEncoder().encode(env("NOTIFY_SECRET"));
  const actual = new TextEncoder().encode(given ?? "");
  return expected.length > 0 && actual.length === expected.length && timingSafeEqual(actual, expected);
}

async function notifyNotes() {
  const now = new Date().toISOString();
  const { data, error } = await db
    .from("love_notes")
    .update({ delivered_at: now })
    .lte("deliver_at", now)
    .is("delivered_at", null)
    .is("cancelled_at", null)
    .select("id, recipient_id");
  if (error) throw error;
  const failed = await sendToEach(
    data.map((n) => n.recipient_id),
    (userId) =>
      pushToPhones(userId, {
        body: NOTE_BODY,
        sound: "default",
        channelId: "notes",
        priority: "high",
        data: { screen: "notes" },
      }),
  );
  await unclaim("love_notes", "delivered_at", data.filter((n) => failed.has(n.recipient_id)).map((n) => n.id));
  return data.length;
}

async function notifyCare() {
  // Without VAPID keys nothing can be sent, so leave requests unclaimed until they are set.
  if (!env("VAPID_PRIVATE_KEY")) return 0;
  const { data, error } = await db
    .from("care_requests")
    .update({ notified_at: new Date().toISOString() })
    .is("notified_at", null)
    .select("id, partner_id");
  if (error) throw error;
  const failed = await sendToEach(data.map((r) => r.partner_id), pushToBrowsers);
  await unclaim("care_requests", "notified_at", data.filter((r) => failed.has(r.partner_id)).map((r) => r.id));
  return data.length;
}

async function notifyCareResponses() {
  const now = new Date().toISOString();
  const { data, error } = await db
    .from("care_requests")
    .update({ response_notified_at: now })
    .in("status", ["acknowledged", "resolved"])
    .is("response_notified_at", null)
    .select("id, requester_id, status");
  if (error) throw error;
  const statusByUser = new Map<string, string>();
  for (const r of data) {
    if (statusByUser.get(r.requester_id) !== "acknowledged") {
      statusByUser.set(r.requester_id, r.status);
    }
  }
  const failed = await sendToEach([...statusByUser.keys()], (userId) =>
    pushToPhones(userId, {
      body: statusByUser.get(userId) === "acknowledged" ? CARE_ACK_BODY : CARE_RESOLVED_BODY,
      channelId: "care",
      priority: "default",
      data: { screen: "care", quiet: true },
    }),
  );
  await unclaim(
    "care_requests",
    "response_notified_at",
    data.filter((r) => failed.has(r.requester_id)).map((r) => r.id),
  );
  return data.length;
}

/** One push per person per run, however many rows they have. Returns the people it failed for. */
async function sendToEach(userIds: string[], send: (userId: string) => Promise<boolean>) {
  const failed = new Set<string>();
  for (const userId of new Set(userIds)) {
    const ok = await send(userId).catch((e) => {
      console.error("send failed:", e instanceof Error ? e.message : e);
      return false;
    });
    if (!ok) failed.add(userId);
  }
  return failed;
}

async function unclaim(table: "love_notes" | "care_requests", column: string, ids: string[]) {
  if (!ids.length) return;
  const { error } = await db.from(table).update({ [column]: null }).in("id", ids);
  if (error) console.error("unclaim failed:", error.message);
}

type ExpoMessage = {
  body: string;
  sound?: "default";
  channelId: string;
  priority: "default" | "high";
  data?: Record<string, unknown>;
};

/** True once a phone accepted it, or when she has no phone left to send to. */
async function pushToPhones(userId: string, message: ExpoMessage) {
  const { data: tokens, error } = await db.from("device_tokens").select("expo_push_token").eq("user_id", userId);
  if (error) throw error;
  if (!tokens.length) return true;

  const res = await fetch(EXPO_SEND_URL, {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify(
      tokens.map((t) => ({
        to: t.expo_push_token,
        title: TITLE,
        body: message.body,
        ...(message.sound && { sound: message.sound }),
        channelId: message.channelId,
        priority: message.priority,
        ...(message.data && { data: message.data }),
      })),
    ),
  });
  if (!res.ok) throw new Error(`Expo push returned ${res.status}`);
  const { data: tickets } = (await res.json()) as {
    data: { status: "ok" | "error"; details?: { error?: string } }[];
  };

  const gone = tokens.filter((_, i) => tickets[i]?.details?.error === "DeviceNotRegistered").map((t) => t.expo_push_token);
  if (gone.length) await db.from("device_tokens").delete().eq("user_id", userId).in("expo_push_token", gone);
  return tickets.some((t) => t.status === "ok") || gone.length === tokens.length;
}

/** True once a browser accepted it, or when he has no subscription left to send to. */
async function pushToBrowsers(userId: string) {
  const { data: subs, error } = await db.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", userId);
  if (error) throw error;

  const vapidDetails = {
    subject: env("VAPID_SUBJECT"),
    publicKey: env("VAPID_PUBLIC_KEY"),
    privateKey: env("VAPID_PRIVATE_KEY"),
  };
  const payload = JSON.stringify({ title: TITLE, body: CARE_BODY });
  let sent = false;
  let gone = 0;
  for (const s of subs) {
    try {
      await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
        TTL: 60 * 60,
        urgency: "high",
        vapidDetails,
      });
      sent = true;
    } catch (e) {
      if (e instanceof WebPushError && (e.statusCode === 404 || e.statusCode === 410)) {
        gone++;
        await db.from("push_subscriptions").delete().eq("user_id", userId).eq("endpoint", s.endpoint);
      } else {
        console.error("web push failed:", e instanceof WebPushError ? e.statusCode : e);
      }
    }
  }
  return sent || gone === subs.length;
}
