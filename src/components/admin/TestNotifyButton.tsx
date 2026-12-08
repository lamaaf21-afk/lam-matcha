"use client";

import { useActionState } from "react";
import { testNotifyAction, type ActionState } from "@/app/admin/actions";

export function TestNotifyButton() {
  const [state, action, pending] = useActionState<ActionState, FormData>(testNotifyAction, undefined);
  return (
    <form action={action} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
      <button className="btn btn-light btn-sm" disabled={pending}>{pending ? "يرسل..." : "جرّبي إشعار تيليجرام"}</button>
      {state?.ok && <span className="hint" style={{ color: "var(--matcha, #4d7c0f)" }}>{state.ok}</span>}
      {state?.error && <span className="hint" style={{ color: "#b42318" }}>{state.error}</span>}
    </form>
  );
}
