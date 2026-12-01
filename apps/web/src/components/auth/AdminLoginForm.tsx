// ─────────────────────────────────────────────────────────────
// ADMIN LOGIN FORM: /admin/login
// File: src/components/auth/AdminLoginForm.tsx
//
// Simpler than LoginForm.tsx on purpose: email + password only. No
// phone codes, no Google, no "keep me logged in" (admin cookies last
// until the browser closes), no sign-up link.
//
// After Cognito accepts the password we check the account is in the
// "admin" group. Anyone else is logged out again and told so, because
// this page must never let a vendor or attendee into the admin panel.
// (The panel checks the group again on the server: requireRole("admin").)
//
// Admins made in the AWS console start with a temporary password, so
// the first log in asks for a new one (CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED).
// ─────────────────────────────────────────────────────────────

"use client";

import { useState } from "react";
import Link from "next/link";
import { confirmSignIn, signIn, signOut } from "aws-amplify/auth";
import { cognitoUserPoolsTokenProvider } from "aws-amplify/auth/cognito";
import { CookieStorage } from "aws-amplify/utils";

import Button from "./Button";
import PasswordField from "./PasswordField";
import TextField from "./TextField";
import formStyles from "./Form.module.css";
import { authErrorMessage } from "@/lib/authErrors";
import { previewMode } from "@/lib/preview";
import { getUserGroups } from "@/lib/session";
import { routes } from "@/lib/routes";

type Errors = { email?: string; password?: string; form?: string };

export default function AdminLoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // set when Cognito asks for a new password on the first log in
  const [needsNewPassword, setNeedsNewPassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  // Logged in: admins go to the panel, everyone else is logged out again.
  async function finish() {
    const groups = await getUserGroups();
    if (groups.includes("admin")) {
      // a full page load, so the server reads the new login cookies straight away
      window.location.assign(routes.adminTools);
      return;
    }
    await signOut();
    setErrors({ form: "This account isn't a Tezera admin. Use the log in page for your account type." });
    setBusy(false);
  }

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: Errors = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) found.email = "Enter your admin email address.";
    if (password === "") found.password = "Enter your password.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    try {
      // start fresh, in case someone else is logged in on this browser
      await signOut();
      // tokens in cookies, so the server can see who is signed in (lib/auth/session.ts);
      // no expiry date, so they go when the browser closes
      cognitoUserPoolsTokenProvider.setKeyValueStorage(
        new CookieStorage({ path: "/", sameSite: "lax", secure: window.location.protocol === "https:" }),
      );

      const { nextStep } = await signIn({ username: email.trim().toLowerCase(), password });
      if (nextStep.signInStep === "CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED") {
        setNeedsNewPassword(true);
        setBusy(false);
        return;
      }
      if (nextStep.signInStep !== "DONE") throw new Error(`Unexpected sign-in step: ${nextStep.signInStep}`);
      await finish();
    } catch (error) {
      setErrors({ form: authErrorMessage(error) });
      setBusy(false);
    }
  }

  async function handleNewPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword.length < 8) {
      setErrors({ password: "Use at least 8 characters with a number, a capital, a small letter and a symbol." });
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const { nextStep } = await confirmSignIn({ challengeResponse: newPassword });
      if (nextStep.signInStep !== "DONE") throw new Error(`Unexpected sign-in step: ${nextStep.signInStep}`);
      await finish();
    } catch (error) {
      setErrors({ form: authErrorMessage(error) });
      setBusy(false);
    }
  }

  if (needsNewPassword) {
    return (
      <div>
        <h2 className={formStyles.title}>Choose a new password</h2>
        <p className={formStyles.subtitle}>This is your first log in, so replace the temporary password you were given.</p>
        <form className={formStyles.form} onSubmit={handleNewPassword} noValidate>
          <PasswordField
            id="new-password"
            label="New password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            error={errors.password}
            hint="8+ characters with a number, a capital, a small letter and a symbol."
          />
          {errors.form && (
            <p className={formStyles.error} role="alert">
              {errors.form}
            </p>
          )}
          <Button type="submit" disabled={busy}>
            {busy ? "One moment…" : "Save and log in"}
          </Button>
        </form>
      </div>
    );
  }

  return (
    <div>
      <h2 className={formStyles.title}>Admin log in</h2>
      <p className={formStyles.subtitle}>For the Tezera team. Log in with your admin email address.</p>

      <form className={formStyles.form} onSubmit={handleLogin} noValidate>
        <TextField
          id="email"
          label="Email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        <PasswordField
          id="password"
          label="Password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />

        {errors.form && (
          <p className={formStyles.error} role="alert">
            {errors.form}
          </p>
        )}

        <Button type="submit" disabled={busy}>
          {busy ? "One moment…" : "Log in"}
        </Button>

        <p className={formStyles.footer}>Forgot your password? Ask another admin to reset it in the AWS console.</p>

        {/* preview mode (`next dev`) has no real log in: the portal's "View as" switch picks the role */}
        {previewMode && (
          <p className={formStyles.footer}>
            Development: <Link href={routes.adminTools}>open the admin panel</Link> and pick &ldquo;Admin&rdquo; in the View as box.
          </p>
        )}
      </form>
    </div>
  );
}
