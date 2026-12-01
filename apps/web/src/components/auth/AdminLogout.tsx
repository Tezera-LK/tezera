// ─────────────────────────────────────────────────────────────
// ADMIN LOGOUT: logs out in the browser, then goes to /admin/login
// File: src/components/auth/AdminLogout.tsx
// ─────────────────────────────────────────────────────────────

"use client";

import { useEffect, useState } from "react";
import { signOut } from "aws-amplify/auth";

import formStyles from "./Form.module.css";
import { routes } from "@/lib/routes";

export default function AdminLogout() {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    signOut()
      // replace, so Back doesn't return to the admin panel
      .then(() => window.location.replace(routes.adminLogIn))
      .catch(() => setFailed(true));
  }, []);

  return (
    <div>
      <h2 className={formStyles.title}>{failed ? "Couldn't log out" : "Logging out…"}</h2>
      {failed && (
        <p className={formStyles.subtitle}>
          Check your connection and <a href={routes.adminLogOut}>try again</a>.
        </p>
      )}
    </div>
  );
}
