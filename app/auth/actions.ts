"use server";

import { auth, canSignUp } from "@/lib/auth/server";
import { redirect } from "next/navigation";

type State = { error: string } | null;

export async function signIn(_prev: State, form: FormData): Promise<State> {
  const { error } = await auth.signIn.email({
    email: String(form.get("email") ?? ""),
    password: String(form.get("password") ?? ""),
  });
  if (error) return { error: error.message || "Could not sign in. Check your email and password." };
  redirect("/");
}

export async function signUp(_prev: State, form: FormData): Promise<State> {
  const email = String(form.get("email") ?? "").trim();
  const gate = await canSignUp(email);
  if (!gate.ok) return { error: gate.reason };
  const password = String(form.get("password") ?? "");
  if (password.length < 10) return { error: "Use a password of at least 10 characters." };
  const { error } = await auth.signUp.email({ email, password, name: String(form.get("name") ?? "") });
  if (error) return { error: error.message || "Could not create the account." };
  redirect("/");
}

export async function signOut() {
  await auth.signOut();
  redirect("/auth/sign-in");
}
