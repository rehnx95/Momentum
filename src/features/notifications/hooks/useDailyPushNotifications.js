import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../../shared/lib/supabase";
import { removeDevicePushSubscription } from "../../../shared/lib/pushSubscriptions";

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY;

export function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

export function isIosHomeScreenInstallRequired() {
  if (typeof navigator === "undefined" || typeof window === "undefined") return false;
  const isIOS =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;
  return isIOS && !isStandalone;
}

function supportsPush() {
  return (
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function currentTimezone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export default function useDailyPushNotifications(userId) {
  const [status, setStatus] = useState("default");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refreshStatus = useCallback(async () => {
    if (!supportsPush()) {
      setStatus("unsupported");
      return;
    }

    const permission = Notification.permission;
    setStatus(permission);
    if (permission !== "granted" || !userId || !supabase) return;

    try {
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (!subscription) return;

      const { data, error: queryError } = await supabase
        .from("push_subscriptions")
        .select("id, enabled, timezone")
        .eq("user_id", userId)
        .eq("endpoint", subscription.endpoint)
        .maybeSingle();
      if (queryError) throw queryError;
      if (data?.enabled) {
        const timezone = currentTimezone();
        if (data.timezone !== timezone) {
          const { error: updateError } = await supabase
            .from("push_subscriptions")
            .update({ timezone })
            .eq("user_id", userId)
            .eq("endpoint", subscription.endpoint);
          if (updateError) throw updateError;
        }
        setStatus("subscribed");
      }
    } catch (statusError) {
      console.error("Could not check the push subscription:", statusError);
      setError("Could not check this device's notification status.");
    }
  }, [userId]);

  useEffect(() => {
    setError("");
    void refreshStatus();
  }, [refreshStatus]);

  const enable = useCallback(async () => {
    if (!userId || !supabase) {
      setError("Sign in to enable notifications.");
      return false;
    }
    if (!supportsPush()) {
      setStatus("unsupported");
      return false;
    }
    if (!VAPID_PUBLIC_KEY) {
      setError("Notifications are not configured. Add VITE_VAPID_PUBLIC_KEY to the app.");
      return false;
    }

    setBusy(true);
    setError("");
    try {
      const permission =
        Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus(permission);
        if (permission === "denied") {
          setError("Notifications are blocked. Allow them for this site in your browser settings.");
        }
        return false;
      }

      // Wait for service worker to be ready (should already be registered on page load)
      let registration = await navigator.serviceWorker.getRegistration();

      // If not registered yet (edge case), register it now
      if (!registration) {
        registration = await navigator.serviceWorker.register("/sw.js");
      }

      // Wait for the service worker to be active
      if (registration.installing || registration.waiting) {
        await new Promise((resolve) => {
          const worker = registration.installing || registration.waiting;
          worker.addEventListener("statechange", () => {
            if (worker.state === "activated") resolve();
          });
        });
      }

      const existingSubscription = await registration.pushManager.getSubscription();
      const subscription =
        existingSubscription ||
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
        }));
      const keys = subscription.toJSON().keys;
      if (!keys?.p256dh || !keys?.auth) {
        throw new Error("The browser returned an incomplete push subscription.");
      }

      const { error: saveError } = await supabase.rpc("register_push_subscription", {
        p_endpoint: subscription.endpoint,
        p_p256dh: keys.p256dh,
        p_auth: keys.auth,
        p_timezone: currentTimezone(),
      });
      if (saveError) {
        if (!existingSubscription) await subscription.unsubscribe();
        throw saveError;
      }
      try {
        localStorage.setItem("momentum:push-endpoint", subscription.endpoint);
      } catch (storageError) {
        console.warn("Could not cache the push endpoint for device cleanup:", storageError);
      }
      setStatus("subscribed");
      return true;
    } catch (enableError) {
      console.error("Could not enable push notifications:", enableError);
      setError(enableError.message || "Could not enable notifications on this device.");
      await refreshStatus();
      return false;
    } finally {
      setBusy(false);
    }
  }, [refreshStatus, userId]);

  const disable = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      await removeDevicePushSubscription(supabase, userId, subscription);
      setStatus(Notification.permission);
      return true;
    } catch (disableError) {
      console.error("Could not disable push notifications:", disableError);
      setError(disableError.message || "Could not disable notifications on this device.");
      await refreshStatus();
      return false;
    } finally {
      setBusy(false);
    }
  }, [refreshStatus, userId]);

  const setEnabled = useCallback((enabled) => (enabled ? enable() : disable()), [disable, enable]);

  return { status, busy, error, setEnabled };
}
