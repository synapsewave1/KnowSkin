"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/components/auth-provider";
import { passwordChecks, usernameOk } from "@/lib/rules";
import { cn } from "cn";

export function LoginScreen() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const message = await signIn(email, password);
    setPending(false);
    if (message) {
      setError(message);
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <AuthFrame
      title="Welcome back"
      subtitle="Log in with the email and password on your KnowSkin account."
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field label="Email" id="email">
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-11 border-white/15 bg-white/5 text-white"
          />
        </Field>
        <Field label="Password" id="password">
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="h-11 border-white/15 bg-white/5 text-white"
          />
        </Field>
        {error ? <p className="text-sm text-[#ff8d8d]">{error}</p> : null}
        <Button
          type="submit"
          disabled={pending}
          className="h-11 bg-[#f4f0e6] text-black hover:bg-[#f4f0e6]/90"
        >
          {pending ? "Logging in…" : "Log in"}
        </Button>
      </form>
      <p className="mt-6 text-sm text-white/60">
        New here?{" "}
        <Link href="/signup" className="text-white underline underline-offset-2">
          Create an account
        </Link>
      </p>
    </AuthFrame>
  );
}

export function SignupScreen() {
  const { signUp } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);
  const checks = passwordChecks(password);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await signUp(email, password, username);
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (result.needsConfirmation) {
      setConfirmEmail(email.trim());
      return;
    }
    router.push("/");
    router.refresh();
  }

  if (confirmEmail) {
    return (
      <AuthFrame
        title="Check your email"
        subtitle={`We sent a confirmation link to ${confirmEmail}. Open it, then log in.`}
      >
        <Link
          href="/login"
          className="inline-flex h-11 items-center justify-center rounded-lg bg-[#f4f0e6] px-4 text-sm font-medium text-black"
        >
          Go to log in
        </Link>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame
      title="Join KnowSkin"
      subtitle="Pick a username. Your password is hashed by Supabase Auth and is never stored in the app."
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field label="Email" id="signup-email">
          <Input
            id="signup-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-11 border-white/15 bg-white/5 text-white"
          />
        </Field>
        <Field label="Username" id="username">
          <Input
            id="username"
            autoComplete="username"
            required
            minLength={3}
            maxLength={20}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            className="h-11 border-white/15 bg-white/5 text-white"
            aria-invalid={username.length > 0 && !usernameOk(username)}
          />
        </Field>
        <Field label="Password" id="signup-password">
          <Input
            id="signup-password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="h-11 border-white/15 bg-white/5 text-white"
          />
        </Field>
        <ul className="space-y-1 text-xs">
          <Check on={checks.length} label="More than 6 characters" />
          <Check on={checks.number} label="At least one number" />
          <Check on={checks.special} label="At least one special character" />
        </ul>
        {error ? <p className="text-sm text-[#ff8d8d]">{error}</p> : null}
        <Button
          type="submit"
          disabled={pending}
          className="h-11 bg-[#f4f0e6] text-black hover:bg-[#f4f0e6]/90"
        >
          {pending ? "Creating account…" : "Sign up"}
        </Button>
      </form>
      <p className="mt-6 text-sm text-white/60">
        Already joined?{" "}
        <Link href="/login" className="text-white underline underline-offset-2">
          Log in
        </Link>
      </p>
    </AuthFrame>
  );
}

function AuthFrame({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="h-full overflow-y-auto px-6 py-10">
      <p className="font-[family-name:var(--font-display)] text-sm tracking-[0.22em] text-white/50 uppercase">
        KnowSkin
      </p>
      <h1 className="mt-6 font-[family-name:var(--font-display)] text-4xl text-[#f4f0e6]">
        {title}
      </h1>
      <p className="mt-3 text-sm leading-6 text-white/60">{subtitle}</p>
      <div className="mt-8">{children}</div>
    </div>
  );
}

function Field({
  label,
  id,
  children,
}: {
  label: string;
  id: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-white/80">
        {label}
      </Label>
      {children}
    </div>
  );
}

function Check({ on, label }: { on: boolean; label: string }) {
  return (
    <li className={cn(on ? "text-[#3DDC97]" : "text-white/40")}>
      {on ? "Ready" : "Need"} · {label}
    </li>
  );
}
