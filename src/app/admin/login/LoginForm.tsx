"use client";

import { useActionState } from "react";
import { loginAction } from "../actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, undefined);
  return (
    <form action={action}>
      <div className="field">
        <label htmlFor="email">البريد الإلكتروني</label>
        <input id="email" name="email" type="email" required autoComplete="username" dir="ltr" />
      </div>
      <div className="field">
        <label htmlFor="password">كلمة المرور</label>
        <input id="password" name="password" type="password" required minLength={8} autoComplete="current-password" dir="ltr" />
      </div>
      {state?.error && <div className="alert" role="alert" style={{ marginBottom: 12 }}>{state.error}</div>}
      <button className="btn btn-block" disabled={pending}>{pending ? "لحظة…" : "دخول"}</button>
    </form>
  );
}
