import { useCallback, useEffect, useRef, useState } from "react";
import { consumeAuthReturnPath } from "../../auth/authReturnPath";

function getAuthenticatedRoute(pathname = window.location.pathname, homePath = "/") {
  const resolvedPathname = pathname === "/" ? homePath : pathname;
  const canonicalPathname = resolvedPathname === "/companies" ? "/practice" : resolvedPathname;
  const profileMatch = pathname.match(/^\/(?:user|u)\/([A-Za-z0-9-]{3,48})\/?$/);
  const showProfile = canonicalPathname === "/profile" || canonicalPathname === "/profile/edit";

  return {
    trackerPage: canonicalPathname === "/" || canonicalPathname === "/tracker",
    companyProblemsPage: canonicalPathname === "/practice",
    dailyLogPage: canonicalPathname === "/daily-log",
    peopleSearchPage: canonicalPathname === "/people",
    selectedPublicUsername: profileMatch ? profileMatch[1].toLowerCase() : "",
    showProfile,
    showSettings: canonicalPathname === "/profile/edit",
  };
}

function getInitialPathname() {
  const returnPath = consumeAuthReturnPath();
  if (!returnPath) {
    if (window.location.pathname !== "/companies") return window.location.pathname;
    window.history.replaceState({}, "", "/practice");
    return "/practice";
  }

  const url = new URL(returnPath, window.location.origin);
  if (url.pathname === "/companies") url.pathname = "/practice";
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  return url.pathname;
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
      const canonicalPath = path === "/companies" ? "/practice" : path;
      const destination = canonicalPath === "/" ? homePath : canonicalPath;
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
