"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp } from "./actions";

export default function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const [state, action, pending] = useActionState(mode === "sign-in" ? signIn : signUp, null);
  const isUp = mode === "sign-up";
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <form action={action} className="card w-full max-w-sm space-y-4">
        <div>
          <img src="/csm-ultron-logo.svg" alt="CSM Ultron" className="mb-5 h-auto w-[250px] max-w-full" />
          <h1 className="mt-1 text-xl font-semibold">{isUp ? "Create your account" : "Sign in"}</h1>
        </div>
        {isUp && (
          <div>
            <label className="label" htmlFor="name">Name</label>
            <input className="input" id="name" name="name" required autoComplete="name" />
          </div>
        )}
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input className="input" id="email" name="email" type="email" required autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input className="input" id="password" name="password" type="password" required minLength={isUp ? 10 : undefined} autoComplete={isUp ? "new-password" : "current-password"} />
        </div>
        {state?.error && <p className="text-sm text-danger" role="alert">{state.error}</p>}
        <button className="btn w-full" disabled={pending}>{pending ? "Please wait…" : isUp ? "Create account" : "Sign in"}</button>
        <p className="text-center text-sm text-muted">
          {isUp ? <>Already have an account? <Link className="text-accent underline" href="/auth/sign-in">Sign in</Link></> : <>First time? <Link className="text-accent underline" href="/auth/sign-up">Create an account</Link></>}
        </p>
      </form>
    </main>
  );
}
