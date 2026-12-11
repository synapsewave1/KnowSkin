"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Home, Plus, RotateCcw, Trophy, UserRound } from "lucide-react";
import { cn } from "cn";
import { getSupabase } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/public";
import { useAuth } from "@/components/auth-provider";
import { RESET_DEMO_EVENT, RESET_DEMO_FLAG, clearLocalDemo } from "@/lib/demo";

const tabs = [
  { href: "/", label: "Home", icon: Home },
  { href: "/leaderboard", label: "Ranks", icon: Trophy },
  { href: "/create", label: "Post", icon: Plus, create: true },
  { href: "/profile", label: "Profile", icon: UserRound },
] as const;

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-[#050506] text-white lg:grid lg:grid-cols-[minmax(0,1fr)_480px_minmax(0,1fr)]">
      <aside className="hidden px-12 py-16 lg:flex lg:flex-col lg:justify-between">
        <div className="max-w-sm">
          <p className="font-[family-name:var(--font-display)] text-5xl tracking-tight text-[#f4f0e6]">
            KnowSkin
          </p>
          <p className="mt-4 text-lg leading-7 text-white/70">
            Dermatology claims, one full-screen post at a time. Call each one
            LEGIT or FAKE.
          </p>
          <p className="mt-6 text-sm leading-6 text-white/45">
            Scored claims pay 1 point when your vote matches the answer. Other
            claims pay 1 point when you match the live majority. A tie awards
            nothing. Votes are not a diagnosis.
          </p>
        </div>
        <p className="text-xs tracking-[0.18em] text-white/30 uppercase">
          Scroll the feed. Post a claim. Climb the ranks.
        </p>
      </aside>
      <div className="relative mx-auto h-dvh w-full max-w-[480px] overflow-hidden bg-black lg:border-x lg:border-white/10">
        <div className="absolute inset-x-0 top-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))]">
          {children}
        </div>
        <Suspense fallback={<NavFallback />}>
        <BottomNav />
      </Suspense>
    </div>
    <div className="hidden lg:block" />
    </div>
  );
}

function NavFallback() {
  return (
    <div className="absolute inset-x-0 bottom-0 z-30 h-[calc(4.25rem+env(safe-area-inset-bottom))] border-t border-white/10 bg-black/90" />
  );
}

function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState(false);

  function restartFeed() {
    sessionStorage.setItem(RESET_DEMO_FLAG, "1");
    if (pathname !== "/") router.push("/");
    window.dispatchEvent(new Event(RESET_DEMO_EVENT));
  }

  async function resetDemo() {
    if (resetting) return;
    setResetting(true);
    setResetError(false);
    if (!isSupabaseConfigured()) {
      clearLocalDemo();
      setResetting(false);
      restartFeed();
      return;
    }
    if (!user) {
      setResetting(false);
      router.push("/login");
      return;
    }
    const { error } = await getSupabase().rpc("reset_demo");
    setResetting(false);
    if (error) {
      setResetError(true);
      return;
    }
    restartFeed();
  }

  return (
    <nav className="absolute inset-x-0 bottom-0 z-30 flex h-[calc(4.25rem+env(safe-area-inset-bottom))] items-start border-t border-white/10 bg-black/90 px-2 pt-2 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
          {tabs.map((tab) => {
            const active =
              tab.href === "/"
                ? pathname === "/"
                : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
            const Icon = tab.icon;
            if ("create" in tab) {
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-label="Post a claim"
                  className="flex flex-1 flex-col items-center gap-1 text-[10px] tracking-wide text-white/70"
                >
                  <span className="-mt-4 flex size-12 items-center justify-center rounded-2xl bg-[#f4f0e6] text-black shadow-[0_8px_24px_rgba(244,240,230,0.18)]">
                    <Plus className="size-6" strokeWidth={2.4} />
                  </span>
                  Post
                </Link>
              );
            }
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-1 flex-col items-center gap-1 pt-1 text-[10px] tracking-wide",
                  active ? "text-white" : "text-white/45",
                )}
              >
                <Icon className="size-6" strokeWidth={active ? 2.4 : 1.7} />
                {tab.label}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => void resetDemo()}
            disabled={resetting}
            aria-label="Reset demo"
            className="flex flex-1 flex-col items-center gap-1 pt-1 text-[10px] tracking-wide text-white/45 disabled:opacity-50"
          >
            <RotateCcw className={cn("size-6", resetting && "animate-spin")} strokeWidth={1.7} />
            {resetError ? "Failed" : "Reset"}
          </button>
        </nav>
  );
}
