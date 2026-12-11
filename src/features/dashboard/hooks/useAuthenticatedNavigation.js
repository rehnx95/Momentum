import { useCallback, useEffect, useRef, useState } from "react";
import { consumeAuthReturnPath } from "../../auth/authReturnPath";

function getAuthenticatedRoute(pathname = window.location.pathname, homePath = "/") {
  const resolvedPathname = pathname === "/" ? homePath : pathname;
  const profileMatch = pathname.match(/^\/(?:user|u)\/([A-Za-z0-9-]{3,48})\/?$/);
  const showProfile = resolvedPathname === "/profile" || resolvedPathname === "/profile/edit";

  return {
    trackerPage: resolvedPathname === "/" || resolvedPathname === "/tracker",
    dailyLogPage: resolvedPathname === "/daily-log",
    peopleSearchPage: resolvedPathname === "/people",
    selectedPublicUsername: profileMatch ? profileMatch[1].toLowerCase() : "",
    showProfile,
    showSettings: resolvedPathname === "/profile/edit",
  };
}

function getInitialPathname() {
  const returnPath = consumeAuthReturnPath();
  if (!returnPath) return window.location.pathname;
  window.history.replaceState({}, "", returnPath);
  return new URL(returnPath, window.location.origin).pathname;
}

export default function useAuthenticatedNavigation(homePath = "/") {
  const [pathname, setPathname] = useState(getInitialPathname);
  const route = getAuthenticatedRoute(pathname, homePath);
  const publicProfileReturnPath = useRef(
    getAuthenticatedRoute().peopleSearchPage ? "/people" : "/",
  );

  useEffect(() => {
    const handlePopState = () => setPathname(window.location.pathname);
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigateTo = useCallback(
    (path) => {
      const destination = path === "/" ? homePath : path;
      if (window.location.pathname !== destination) {
        window.history.pushState({}, "", destination);
      }
      setPathname(destination);
    },
    [homePath],
  );

  const openPublicProfile = useCallback(
    (username) => {
      publicProfileReturnPath.current = "/people";
      navigateTo(`/user/${encodeURIComponent(username)}`);
    },
    [navigateTo],
  );

  const returnFromPublicProfile = useCallback(() => {
    navigateTo(publicProfileReturnPath.current || "/");
  }, [navigateTo]);

  return {
    ...route,
    navigateTo,
    openPublicProfile,
    publicProfileReturnPath,
    returnFromPublicProfile,
  };
}
