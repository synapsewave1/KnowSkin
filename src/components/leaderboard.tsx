"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/public";
import { LOCAL_VOTER_ID, RESET_DEMO_EVENT, localScore } from "@/lib/demo";

type Row = {
  userId: string;
  username: string;
  points: number;
  votesCast: number;
};

export function Leaderboard() {
  const [rows, setRows] = useState<Row[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      const timer = window.setTimeout(() => {
        const score = localScore();
        setRows(
          score.votesCast === 0
            ? []
            : [
                {
                  userId: LOCAL_VOTER_ID,
                  username: "you",
                  points: score.points,
                  votesCast: score.votesCast,
                },
              ],
        );
        setStatus("ready");
      }, 0);
      const onReset = () => {
        setRows([]);
        setStatus("ready");
      };
      window.addEventListener(RESET_DEMO_EVENT, onReset);
      return () => {
        window.clearTimeout(timer);
        window.removeEventListener(RESET_DEMO_EVENT, onReset);
      };
    }
    const supabase = getSupabase();
    let active = true;
    async function load() {
      const [profiles, scores] = await Promise.all([
        supabase.from("profiles").select("id, username"),
        supabase.from("leaderboard").select("user_id, points, votes_cast"),
      ]);
      if (!active) return;
      if (profiles.error || scores.error) {
        setStatus("error");
        return;
      }
      const scoreByUser = new Map(
        (scores.data ?? []).map((row) => [
          row.user_id as string,
          {
            points: row.points as number,
            votesCast: row.votes_cast as number,
          },
        ]),
      );
      const next = (profiles.data ?? [])
        .map((profile) => {
          const score = scoreByUser.get(profile.id);
          return {
            userId: profile.id as string,
            username: profile.username as string,
            points: score?.points ?? 0,
            votesCast: score?.votesCast ?? 0,
          };
        })
        .sort((a, b) => b.points - a.points || b.votesCast - a.votesCast || a.username.localeCompare(b.username));
      setRows(next);
      setStatus("ready");
    }
    void load();
    const channel = supabase
      .channel("knowskin-ranks")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "votes" },
        () => void load(),
      )
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, []);

  return (
    <div className="h-full overflow-y-auto px-5 py-8">
      <h1 className="font-[family-name:var(--font-display)] text-4xl text-[#f4f0e6]">
        Ranks
      </h1>
      <p className="mt-2 text-sm leading-6 text-white/55">
        1 point when your vote matches a claim’s scored answer. Claims without one still pay 1 point for matching the current majority. Ties pay nothing.
      </p>
      {status === "loading" ? (
        <p className="mt-10 text-sm text-white/45">Loading ranks…</p>
      ) : null}
      {status === "error" ? (
        <p className="mt-10 text-sm text-[#ff8d8d]">Ranks didn’t load.</p>
      ) : null}
      {status === "ready" && rows.length === 0 ? (
        <p className="mt-10 text-sm leading-6 text-white/55">
          No one has joined yet. Sign up, then call a post LEGIT or FAKE.
        </p>
      ) : null}
      <ol className="mt-6 space-y-2">
        {rows.map((row, index) => (
          <li key={row.userId}>
            <Link
              href={row.userId === LOCAL_VOTER_ID ? "/" : `/u/${row.username}`}
              className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-3"
            >
              <span
                className={`w-8 text-center font-[family-name:var(--font-display)] text-lg ${
                  index === 0
                    ? "text-[#f5d27a]"
                    : index === 1
                      ? "text-[#d9dde6]"
                      : index === 2
                        ? "text-[#e0a878]"
                        : "text-white/40"
                }`}
              >
                {index + 1}
              </span>
              <span className="flex size-10 items-center justify-center rounded-full bg-white/10 text-sm font-semibold">
                {row.username.slice(0, 1).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  @{row.username}
                </span>
                <span className="text-[11px] text-white/45">
                  {row.votesCast} {row.votesCast === 1 ? "vote" : "votes"}
                </span>
              </span>
              <span className="text-right">
                <span className="block font-[family-name:var(--font-display)] text-2xl">
                  {row.points}
                </span>
                <span className="text-[10px] tracking-wide text-white/40 uppercase">
                  pts
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
