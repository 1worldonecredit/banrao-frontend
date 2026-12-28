import React from "react";
import { Navigate, useLocation } from "react-router-dom";

function readAuthSession() {
  try {
    const raw =
      localStorage.getItem("banrao_auth_session") ||
      localStorage.getItem("cyrus_trust_session_v1") ||
      sessionStorage.getItem("banrao_auth_session");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const token = parsed?.session_token || parsed?.token || parsed?.access_token;
    const accountId = parsed?.account_id || parsed?.user?.account_id;
    if (!token && !accountId) return null;
    if (parsed?.expires_at && new Date(parsed.expires_at).getTime() <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export default function ProtectedRoute({ children, allowedRoles = null }) {
  const location = useLocation();
  const session = readAuthSession();

  if (!session) {
    const redirectTarget = `${location.pathname}${location.search || ""}`;
    try {
      sessionStorage.setItem("banrao_post_login_redirect", redirectTarget);
    } catch {}
    return <Navigate to="/login" replace state={{ from: redirectTarget, reason: "AUTH_REQUIRED" }} />;
  }

  if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
    const role = String(
      session?.role || session?.member_role || session?.user?.role || ""
    ).toUpperCase();
    const allowed = allowedRoles.map((r) => String(r).toUpperCase());
    if (!allowed.includes(role)) {
      return <Navigate to="/unauthorized" replace />;
    }
  }

  return children;
}
