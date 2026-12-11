const PUSH_ENDPOINT_STORAGE_KEY = "momentum:push-endpoint";

function getStoredEndpoint() {
  try {
    return localStorage.getItem(PUSH_ENDPOINT_STORAGE_KEY);
  } catch {
    return null;
  }
}

export async function removeDevicePushSubscription(client, userId, subscription) {
  const endpoint =
    typeof subscription === "string" ? subscription : subscription?.endpoint || getStoredEndpoint();
  if (!endpoint) return;

  let databaseError = null;
  try {
    const { error } = await client
      .from("push_subscriptions")
      .delete()
      .eq("user_id", userId)
      .eq("endpoint", endpoint);
    databaseError = error;
  } catch (error) {
    databaseError = error;
  }

  let unsubscribeError = null;
  if (typeof subscription !== "string" && subscription) {
    try {
      const unsubscribed = await subscription.unsubscribe();
      if (!unsubscribed)
        unsubscribeError = new Error("The browser did not unsubscribe this device.");
    } catch (error) {
      unsubscribeError = error;
    }
  }

  if (databaseError) {
    throw new Error(`Could not remove this device's push subscription: ${databaseError.message}`);
  }
  if (unsubscribeError) {
    throw new Error(`Could not unsubscribe this device: ${unsubscribeError.message}`);
  }
  try {
    if (localStorage.getItem(PUSH_ENDPOINT_STORAGE_KEY) === endpoint) {
      localStorage.removeItem(PUSH_ENDPOINT_STORAGE_KEY);
    }
  } catch (error) {
    console.warn("Could not clear the cached push endpoint:", error);
  }
}

export async function removeCurrentDevicePushSubscription(client, userId) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager?.getSubscription();
  await removeDevicePushSubscription(client, userId, subscription);
}
