import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

type DueSubscription = {
  subscription_id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  local_date: string;
};

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const vapidPublicKey = Deno.env.get("VAPID_PUBLIC_KEY");
const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY");
const vapidSubject = Deno.env.get("VAPID_SUBJECT");
const cronSecret = Deno.env.get("CRON_SECRET");

if (
  !supabaseUrl ||
  !serviceRoleKey ||
  !vapidPublicKey ||
  !vapidPrivateKey ||
  !vapidSubject ||
  !cronSecret
) {
  throw new Error("Supabase service, VAPID, and scheduler secrets must be configured.");
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function finishSubscription(subscription: DueSubscription, sent: boolean) {
  const { error } = await supabase.rpc("finish_daily_push_subscription", {
    p_subscription_id: subscription.subscription_id,
    p_local_date: subscription.local_date,
    p_sent: sent,
  });
  if (error) throw error;
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);
  if (request.headers.get("x-cron-secret") !== cronSecret) {
    return jsonResponse({ error: "Unauthorized." }, 401);
  }

  const { data: dueSubscriptions, error: claimError } = await supabase.rpc(
    "claim_due_push_subscriptions",
    { p_limit: 500 },
  );
  if (claimError) {
    console.error("Could not claim daily push subscriptions:", claimError.message);
    return jsonResponse({ error: "Could not claim daily push subscriptions." }, 500);
  }

  let delivered = 0;
  let expired = 0;
  let retrying = 0;
  const payload = JSON.stringify({
    title: "Momentum daily reminder",
    body: "Take a moment to log your progress today.",
    url: "/daily-log",
  });
  const subscriptions = (dueSubscriptions || []) as DueSubscription[];

  for (let offset = 0; offset < subscriptions.length; offset += 25) {
    const batch = subscriptions.slice(offset, offset + 25);
    await Promise.all(
      batch.map(async (subscription) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: subscription.endpoint,
              keys: { p256dh: subscription.p256dh, auth: subscription.auth },
            },
            payload,
            { TTL: 600, urgency: "high" },
          );
        } catch (sendError) {
          const statusCode =
            typeof sendError === "object" && sendError !== null && "statusCode" in sendError
              ? Number(sendError.statusCode)
              : 0;
          if (statusCode === 404 || statusCode === 410) {
            const { error: deleteError } = await supabase
              .from("push_subscriptions")
              .delete()
              .eq("id", subscription.subscription_id);
            if (deleteError) {
              console.error("Could not remove an expired push endpoint:", deleteError.message);
              await finishSubscription(subscription, false);
              retrying += 1;
            } else {
              expired += 1;
            }
            return;
          }

          console.error(`Daily push failed with status ${statusCode}; it will be retried.`);
          await finishSubscription(subscription, false);
          retrying += 1;
          return;
        }

        await finishSubscription(subscription, true);
        delivered += 1;
      }),
    );
  }

  return jsonResponse({
    claimed: subscriptions.length,
    delivered,
    expired,
    retrying,
  });
});
