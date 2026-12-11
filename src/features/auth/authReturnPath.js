const AUTH_RETURN_PATH_KEY = "momentum:auth-return-path";

export function saveAuthReturnPath() {
  try {
    sessionStorage.setItem(
      AUTH_RETURN_PATH_KEY,
      `${window.location.pathname}${window.location.search}`,
    );
  } catch (error) {
    console.warn("Could not save the sign-in return path:", error);
  }
}

export function clearAuthReturnPath() {
  try {
    sessionStorage.removeItem(AUTH_RETURN_PATH_KEY);
  } catch (error) {
    console.warn("Could not clear the sign-in return path:", error);
  }
}

export function consumeAuthReturnPath() {
  if (typeof sessionStorage === "undefined") return "";
  try {
    const storedPath = sessionStorage.getItem(AUTH_RETURN_PATH_KEY);
    sessionStorage.removeItem(AUTH_RETURN_PATH_KEY);
    if (!storedPath || !storedPath.startsWith("/") || storedPath.startsWith("//")) return "";
    const url = new URL(storedPath, window.location.origin);
    if (url.origin !== window.location.origin) return "";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch (error) {
    console.warn("Could not restore the sign-in return path:", error);
    return "";
  }
}
