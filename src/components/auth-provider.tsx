"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/public";
import { passwordOk, usernameOk } from "@/lib/rules";

type AuthContextValue = {
  ready: boolean;
  user: User | null;
  username: string | null;
  profileLoaded: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (
    email: string,
    password: string,
    username: string,
  ) => Promise<{ error: string | null; needsConfirmation: boolean }>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const offlineAccount =
  "Accounts need the connected backend. You can still vote on the sample claims.";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const configured = isSupabaseConfigured();
  const supabase = useMemo(
    () => (configured ? getSupabase() : null),
    [configured],
  );
  const [ready, setReady] = useState(!configured);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<{
    id: string;
    username: string | null;
  } | null>(null);
  const username = user && profile?.id === user.id ? profile.username : null;
  const profileLoaded = !user || profile?.id === user.id;

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setUser(data.session?.user ?? null);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setReady(true);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [supabase]);

  useEffect(() => {
    if (!user || !supabase) return;
    let active = true;
    const userId = user.id;
    supabase
      .from("profiles")
      .select("username")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (active) {
          setProfile({ id: userId, username: data?.username ?? null });
        }
      });
    return () => {
      active = false;
    };
  }, [supabase, user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      user,
      username,
      profileLoaded,
      async signIn(email, password) {
        if (!supabase) return offlineAccount;
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (!error) return null;
        const message = error.message.toLowerCase();
        if (message.includes("invalid login") || message.includes("invalid credentials")) {
          return "That email and password don't match.";
        }
        if (message.includes("email not confirmed")) {
          return "Confirm your email first, then log in.";
        }
        return error.message;
      },
      async signUp(email, password, usernameValue) {
        const handle = usernameValue.trim();
        if (!usernameOk(handle)) {
          return {
            error: "Usernames are 3–20 characters: letters, numbers, and underscores.",
            needsConfirmation: false,
          };
        }
        if (!passwordOk(password)) {
          return {
            error:
              "Use more than 6 characters, with at least one number and one special character.",
            needsConfirmation: false,
          };
        }
        if (!supabase) {
          return { error: offlineAccount, needsConfirmation: false };
        }
        const { data: existing } = await supabase
          .from("profiles")
          .select("id")
          .ilike("username", handle)
          .maybeSingle();
        if (existing) {
          return { error: "That username is taken.", needsConfirmation: false };
        }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { username: handle },
            emailRedirectTo:
              typeof window === "undefined" ? undefined : window.location.origin,
          },
        });
        if (error) {
          const message = error.message.toLowerCase();
          const code = "code" in error ? String(error.code) : "";
          if (
            code === "over_email_send_rate_limit" ||
            message.includes("rate limit")
          ) {
            return {
              error:
                "Supabase stopped sending signup mail for this hour. In the Supabase dashboard, open Authentication, then Sign In / Providers, and turn off Confirm email. Then submit this form again. You can also wait an hour and use an email that is on your Supabase team.",
              needsConfirmation: false,
            };
          }
          if (message.includes("not authorized")) {
            return {
              error:
                "Supabase’s built-in mail only sends to addresses on your Supabase team. Use one of those, or turn off Confirm email under Authentication → Sign In / Providers.",
              needsConfirmation: false,
            };
          }
          if (message.includes("already")) {
            return {
              error: "That email is already registered. Log in instead.",
              needsConfirmation: false,
            };
          }
          if (message.includes("username")) {
            return { error: error.message, needsConfirmation: false };
          }
          return { error: error.message, needsConfirmation: false };
        }
        return {
          error: null,
          needsConfirmation: !data.session,
        };
      },
      async signOut() {
        if (!supabase) return;
        await supabase.auth.signOut();
      },
    }),
    [profileLoaded, ready, supabase, user, username],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
