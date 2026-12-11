"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { getSupabase, videoPublicUrl } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/public";
import { localScore } from "@/lib/demo";
import { normalizePost, POST_SELECT, tally, type Post } from "@/lib/rules";

export function OwnProfile() {
  const { ready, user, username, profileLoaded, signOut } = useAuth();
  const router = useRouter();

  if (!ready || (user && !profileLoaded)) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-white/50">
        Loading…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex h-full flex-col justify-center px-6">
        <h1 className="font-[family-name:var(--font-display)] text-4xl text-[#f4f0e6]">
          Your profile
        </h1>
        <p className="mt-3 text-sm leading-6 text-white/60">
          Log in to see your points, posts, and votes.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex h-11 items-center justify-center rounded-lg bg-[#f4f0e6] px-4 text-sm font-medium text-black"
        >
          Log in
        </Link>
      </div>
    );
  }

  if (!username) {
    return (
      <div className="flex h-full items-center justify-center px-6 text-sm text-white/60">
        This account has no username yet.
      </div>
    );
  }

  return (
    <ProfileBody
      username={username}
      isSelf
      onSignOut={async () => {
        await signOut();
        router.push("/");
        router.refresh();
      }}
    />
  );
}

export function PublicProfile({ username }: { username: string }) {
  return <ProfileBody username={username} isSelf={false} />;
}

function ProfileBody({
  username,
  isSelf,
  onSignOut,
}: {
  username: string;
  isSelf: boolean;
  onSignOut?: () => Promise<void>;
}) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [points, setPoints] = useState(0);
  const [votesCast, setVotesCast] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "error">(
    "loading",
  );

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      const timer = window.setTimeout(() => {
        if (!isSelf) {
          setStatus("missing");
          return;
        }
        const score = localScore();
        setPoints(score.points);
        setVotesCast(score.votesCast);
        setPosts([]);
        setStatus("ready");
      }, 0);
      return () => window.clearTimeout(timer);
    }
    const supabase = getSupabase();
    let active = true;
    async function load() {
      const profile = await supabase
        .from("profiles")
        .select("id, username")
        .ilike("username", username)
        .maybeSingle();
      if (!active) return;
      if (profile.error) {
        setStatus("error");
        return;
      }
      if (!profile.data) {
        setStatus("missing");
        return;
      }
      const [postResult, scoreResult] = await Promise.all([
        supabase
          .from("posts")
          .select(POST_SELECT)
          .eq("author_id", profile.data.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("leaderboard")
          .select("points, votes_cast")
          .eq("user_id", profile.data.id)
          .maybeSingle(),
      ]);
      if (!active) return;
      if (postResult.error || scoreResult.error) {
        setStatus("error");
        return;
      }
      setPosts((postResult.data ?? []).map((row) => normalizePost(row)));
      setPoints(scoreResult.data?.points ?? 0);
      setVotesCast(scoreResult.data?.votes_cast ?? 0);
      setStatus("ready");
    }
    void load();
    return () => {
      active = false;
    };
  }, [isSelf, username]);

  if (status === "loading") {
    return (
      <div className="flex h-full items-center justify-center text-sm text-white/50">
        Loading profile…
      </div>
    );
  }
  if (status === "missing") {
    return (
      <div className="flex h-full flex-col justify-center px-6">
        <p className="text-lg">@{username} isn’t on KnowSkin.</p>
      </div>
    );
  }
  if (status === "error") {
    return (
      <div className="flex h-full items-center justify-center px-6 text-sm text-[#ff8d8d]">
        This profile didn’t load.
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto px-5 py-8">
      <div className="flex items-center gap-4">
        <div className="flex size-20 items-center justify-center rounded-full bg-white/10 font-[family-name:var(--font-display)] text-3xl">
          {username.slice(0, 1).toUpperCase()}
        </div>
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-3xl text-[#f4f0e6]">
            @{username}
          </h1>
          <p className="mt-1 text-xs tracking-wide text-white/45 uppercase">
            {isSelf ? "Your account" : "Member"}
          </p>
        </div>
      </div>
      <dl className="mt-6 grid grid-cols-3 gap-2 text-center">
        <Stat label="Points" value={points} />
        <Stat label="Votes" value={votesCast} />
        <Stat label="Posts" value={posts.length} />
      </dl>
      {isSelf && onSignOut ? (
        <button
          type="button"
          onClick={() => void onSignOut()}
          className="mt-4 text-sm text-white/50 underline underline-offset-2"
        >
          Log out
        </button>
      ) : null}
      <h2 className="mt-8 text-xs tracking-[0.18em] text-white/40 uppercase">Posts</h2>
      {posts.length === 0 ? (
        <p className="mt-3 text-sm text-white/55">
          {isSelf ? "You haven’t posted a claim yet." : "No posts yet."}
        </p>
      ) : (
        <ul className="mt-3 grid grid-cols-3 gap-1.5">
          {posts.map((post) => {
            const counts = tally(post.votes);
            const thumb = post.video_path ? videoPublicUrl(post.video_path) : null;
            const image =
              post.source_kind === "image" && post.source_url ? post.source_url : null;
            return (
              <li key={post.id}>
                <Link
                  href={`/?post=${post.id}`}
                  className="relative flex aspect-[3/4] items-end overflow-hidden rounded-lg bg-white/5 p-2"
                >
                  {image ? (
                    <img
                      src={image}
                      alt=""
                      className="absolute inset-0 size-full object-cover"
                    />
                  ) : thumb ? (
                    <video
                      src={thumb}
                      muted
                      playsInline
                      preload="metadata"
                      className="absolute inset-0 size-full object-cover"
                    />
                  ) : null}
                  <span className="relative line-clamp-4 text-[11px] leading-4 text-white">
                    {post.caption}
                  </span>
                  <span className="absolute top-1.5 right-1.5 rounded-full bg-black/60 px-1.5 py-0.5 text-[9px] tracking-wide uppercase">
                    {counts.majority ?? "split"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-white/10 py-3">
      <dt className="text-[10px] tracking-[0.16em] text-white/40 uppercase">{label}</dt>
      <dd className="mt-1 font-[family-name:var(--font-display)] text-2xl">{value}</dd>
    </div>
  );
}
