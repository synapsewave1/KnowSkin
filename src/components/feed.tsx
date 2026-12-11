"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Heart } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { getSupabase, videoPublicUrl } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/public";
import {
  earnsPoint,
  hostOf,
  normalizePost,
  POST_SELECT,
  scoredAnswer,
  sourceLabel,
  tally,
  youtubeId,
  type Choice,
  type Post,
} from "@/lib/rules";
import {
  LOCAL_VOTER_ID,
  RESET_DEMO_EVENT,
  RESET_DEMO_FLAG,
  samplePosts,
  saveLocalVote,
  toggleLocalLike,
} from "@/lib/demo";
import { cn } from "cn";

export function FeedFallback() {
  return (
    <div className="flex h-full items-center justify-center bg-black text-sm text-white/50">
      Loading the feed…
    </div>
  );
}

export function Feed() {
  const configured = isSupabaseConfigured();
  const { user } = useAuth();
  const router = useRouter();
  const search = useSearchParams();
  const focusId = search.get("post");
  const scroller = useRef<HTMLDivElement>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [muted, setMuted] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!configured) {
      setPosts(samplePosts());
      setStatus("ready");
      return;
    }
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("posts")
      .select(POST_SELECT)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) {
      setStatus("error");
      return;
    }
    setPosts((data ?? []).map((row) => normalizePost(row)));
    setStatus("ready");
  }, [configured]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    if (!configured) {
      return () => window.clearTimeout(timer);
    }
    const supabase = getSupabase();
    const channel = supabase
      .channel("knowskin-feed")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "posts" },
        () => void load(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "votes" },
        () => void load(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "likes" },
        () => void load(),
      )
      .subscribe();
    return () => {
      window.clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [configured, load]);

  const scrollToFirst = useCallback((behavior: ScrollBehavior = "smooth") => {
    const root = scroller.current;
    if (!root) return;
    root.scrollTo({ top: 0, behavior });
  }, []);

  useEffect(() => {
    if (status !== "ready") return;
    if (sessionStorage.getItem(RESET_DEMO_FLAG) !== "1") return;
    sessionStorage.removeItem(RESET_DEMO_FLAG);
    scrollToFirst("auto");
  }, [scrollToFirst, status]);

  useEffect(() => {
    const onReset = () => {
      sessionStorage.removeItem(RESET_DEMO_FLAG);
      scrollToFirst("smooth");
      void load();
    };
    window.addEventListener(RESET_DEMO_EVENT, onReset);
    return () => window.removeEventListener(RESET_DEMO_EVENT, onReset);
  }, [load, scrollToFirst]);

  useEffect(() => {
    if (!focusId || status !== "ready") return;
    if (sessionStorage.getItem(RESET_DEMO_FLAG) === "1") return;
    const node = scroller.current?.querySelector<HTMLElement>(
      `[data-post="${focusId}"]`,
    );
    node?.scrollIntoView({ block: "start" });
  }, [focusId, status, posts.length]);

  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        const id = visible?.target.getAttribute("data-post");
        if (id) setActiveId(id);
      },
      { root, threshold: [0.6, 0.85] },
    );
    root.querySelectorAll("[data-post]").forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [posts]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const root = scroller.current;
      if (!root) return;
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      root.scrollBy({
        top: event.key === "ArrowDown" ? root.clientHeight : -root.clientHeight,
        behavior: "smooth",
      });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function showNext(postId: string) {
    const root = scroller.current;
    if (!root) return;
    const slides = [...root.querySelectorAll<HTMLElement>("[data-post]")];
    const index = slides.findIndex((slide) => slide.dataset.post === postId);
    const next = slides[index + 1];
    if (!next) return;
    const top =
      next.getBoundingClientRect().top -
      root.getBoundingClientRect().top +
      root.scrollTop;
    root.scrollTo({ top, behavior: "smooth" });
  }

  async function vote(post: Post, choice: Choice) {
    if (!configured) {
      showNext(post.id);
      saveLocalVote(post.id, choice);
      setPosts(samplePosts());
      return;
    }
    if (!user) {
      router.push("/login");
      return;
    }
    const supabase = getSupabase();
    showNext(post.id);
    const previous = posts;
    setPosts((current) =>
      current.map((item) => {
        if (item.id !== post.id) return item;
        const votes = item.votes.filter((entry) => entry.user_id !== user.id);
        votes.push({ user_id: user.id, choice });
        return { ...item, votes };
      }),
    );
    const { error } = await supabase.from("votes").upsert(
      { post_id: post.id, user_id: user.id, choice },
      { onConflict: "post_id,user_id" },
    );
    if (error) setPosts(previous);
  }

  async function toggleLike(post: Post) {
    if (!configured) {
      toggleLocalLike(post.id);
      setPosts(samplePosts());
      return;
    }
    if (!user) {
      router.push("/login");
      return;
    }
    const supabase = getSupabase();
    const liked = post.likes.some((like) => like.user_id === user.id);
    const previous = posts;
    setPosts((current) =>
      current.map((item) => {
        if (item.id !== post.id) return item;
        const likes = liked
          ? item.likes.filter((like) => like.user_id !== user.id)
          : [...item.likes, { user_id: user.id }];
        return { ...item, likes };
      }),
    );
    const result = liked
      ? await supabase
          .from("likes")
          .delete()
          .eq("post_id", post.id)
          .eq("user_id", user.id)
      : await supabase
          .from("likes")
          .insert({ post_id: post.id, user_id: user.id });
    if (result.error) setPosts(previous);
  }

  if (status === "loading") return <FeedFallback />;

  if (status === "error") {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 px-8 text-center">
        <p className="text-lg text-white">The feed didn’t load.</p>
        <button
          type="button"
          onClick={() => {
            setStatus("loading");
            void load();
          }}
          className="rounded-full border border-white/20 px-4 py-2 text-sm"
        >
          Try again
        </button>
      </div>
    );
  }

  if (posts.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-5 px-8 text-center">
        <p className="font-[family-name:var(--font-display)] text-4xl text-[#f4f0e6]">
          The feed is quiet.
        </p>
        <p className="max-w-xs text-sm leading-6 text-white/60">
          Post a dermatology claim from Reddit, X, or a video. People scroll it
          and call it LEGIT or FAKE.
        </p>
        <Link
          href={user ? "/create" : "/signup"}
          className="rounded-full bg-[#f4f0e6] px-5 py-2.5 text-sm font-semibold text-black"
        >
          {user ? "Post a claim" : "Sign up to post"}
        </Link>
      </div>
    );
  }

  return (
    <div ref={scroller} className="snap-feed bg-black">
      {posts.map((post) => (
        <Slide
          key={post.id}
          post={post}
          active={activeId === post.id}
          muted={muted}
          userId={user?.id ?? (configured ? null : LOCAL_VOTER_ID)}
          onToggleMute={() => setMuted((value) => !value)}
          onVote={(choice) => void vote(post, choice)}
          onLike={() => void toggleLike(post)}
        />
      ))}
    </div>
  );
}

function Slide({
  post,
  active,
  muted,
  userId,
  onToggleMute,
  onVote,
  onLike,
}: {
  post: Post;
  active: boolean;
  muted: boolean;
  userId: string | null;
  onToggleMute: () => void;
  onVote: (choice: Choice) => void;
  onLike: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastTap = useRef(0);
  const [burst, setBurst] = useState(false);
  const counts = tally(post.votes);
  const mine = post.votes.find((vote) => vote.user_id === userId)?.choice ?? null;
  const liked = userId
    ? post.likes.some((like) => like.user_id === userId)
    : false;
  const answer = scoredAnswer(post.correct_choice, counts.majority);
  const point = earnsPoint(mine, answer);
  const videoSrc = post.video_path ? videoPublicUrl(post.video_path) : null;
  const imageSrc =
    post.source_kind === "image" && post.source_url ? post.source_url : null;
  const embed =
    !videoSrc && !imageSrc && post.source_url ? youtubeId(post.source_url) : null;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (active) {
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  }, [active]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted]);

  function handleTap() {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      setBurst(true);
      window.setTimeout(() => setBurst(false), 500);
      if (!liked) onLike();
    }
    lastTap.current = now;
  }

  const lean = post.correct_choice
    ? "Scored claim"
    : counts.majority === "legit"
      ? "Community lean: LEGIT"
      : counts.majority === "fake"
        ? "Community lean: FAKE"
        : counts.legit + counts.fake === 0
          ? "No votes yet"
          : "Split vote";

  const scoredWord = post.correct_choice === "fake" ? "FAKE" : "LEGIT";
  const pointLine = post.correct_choice
    ? !mine
      ? "Call it. 1 point if you match the scored answer."
      : point
        ? "Correct. 1 point."
        : `Missed. This claim is scored ${scoredWord}.`
    : !mine
      ? "Call it. A point lands if you match the majority."
      : counts.majority === null
        ? "Split. No point until one side leads."
        : point
          ? "With the majority. 1 point."
          : "Against the majority. No point on this one.";

  return (
    <article
      data-post={post.id}
      className="snap-slide relative overflow-hidden bg-black"
      onClick={handleTap}
    >
      {videoSrc ? (
        <video
          ref={videoRef}
          src={videoSrc}
          className="absolute inset-0 size-full object-cover"
          playsInline
          loop
          muted={muted}
          preload="metadata"
        />
      ) : imageSrc ? (
        <div className="absolute inset-x-0 top-14 bottom-64 flex items-center justify-center px-3">
          <img
            src={imageSrc}
            alt={post.caption}
            className="max-h-full max-w-full rounded-xl object-contain"
          />
        </div>
      ) : embed ? (
        <iframe
          title={post.caption}
          src={`https://www.youtube.com/embed/${embed}?rel=0`}
          className="absolute inset-0 size-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <div className="absolute inset-0 flex items-center bg-[radial-gradient(circle_at_top,#3a2a22,transparent_42%),linear-gradient(180deg,#1a120e,#050505)] px-8 pb-40">
          <p className="font-[family-name:var(--font-display)] text-3xl leading-tight text-[#f4f0e6]">
            {post.caption}
          </p>
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/70 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black via-black/75 to-transparent" />
      <p className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 font-[family-name:var(--font-display)] text-sm tracking-[0.22em] text-white/80 uppercase">
        KnowSkin
      </p>
      {videoSrc ? (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onToggleMute();
          }}
          className="absolute top-4 right-4 z-10 rounded-full border border-white/20 bg-black/40 px-3 py-1 text-xs text-white"
        >
          {muted ? "Sound off" : "Sound on"}
        </button>
      ) : null}
      {burst ? (
        <Heart className="pointer-events-none absolute top-1/3 left-1/2 size-24 -translate-x-1/2 fill-white text-white opacity-90" />
      ) : null}
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onLike();
        }}
        className="absolute right-3 bottom-44 z-10 flex flex-col items-center gap-1 text-white"
        aria-label={liked ? "Remove like" : "Like"}
        aria-pressed={liked}
      >
        <Heart
          className={cn("size-8", liked && "fill-[#ff4d6d] text-[#ff4d6d]")}
        />
        <span className="text-xs">{post.likes.length}</span>
      </button>
      <div
        className="absolute inset-x-4 bottom-36 z-10 pr-12"
        onClick={(event) => event.stopPropagation()}
      >
        <Link
          href={`/u/${post.author?.username ?? ""}`}
          className="text-sm font-semibold"
        >
          @{post.author?.username ?? "member"}
        </Link>
        {videoSrc || embed || imageSrc ? (
          <p className="mt-1 line-clamp-3 text-sm leading-5 text-white/90">
            {post.caption}
          </p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] tracking-wide text-white/70 uppercase">
          <span className="rounded-full border border-white/20 px-2 py-0.5">
            {sourceLabel(post.source_kind)}
          </span>
          {post.source_url && !imageSrc ? (
            <a
              href={post.source_url}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-white/30 underline-offset-2"
            >
              {hostOf(post.source_url)}
            </a>
          ) : null}
        </div>
      </div>
      <div
        className="absolute inset-x-3 bottom-3 z-10"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-2 flex items-center justify-between text-[11px] text-white/70">
          <span>{lean}</span>
          <span>
            {counts.legit} legit · {counts.fake} fake
          </span>
        </div>
        <p className="mb-2 text-[11px] text-white/50">{pointLine}</p>
        <div className="grid grid-cols-2 gap-2">
          <VerdictButton
            label="LEGIT"
            tone="legit"
            pressed={mine === "legit"}
            onClick={() => onVote("legit")}
          />
          <VerdictButton
            label="FAKE"
            tone="fake"
            pressed={mine === "fake"}
            onClick={() => onVote("fake")}
          />
        </div>
        <p className="mt-2 text-center text-[10px] tracking-wide text-white/35">
          Votes are not a diagnosis.
        </p>
      </div>
    </article>
  );
}

function VerdictButton({
  label,
  tone,
  pressed,
  onClick,
}: {
  label: string;
  tone: Choice;
  pressed: boolean;
  onClick: () => void;
}) {
  const legit = tone === "legit";
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "h-12 rounded-full border-2 bg-transparent text-sm font-bold tracking-[0.18em]",
        legit
          ? "border-[#3DDC97] text-[#3DDC97]"
          : "border-[#ff4d4d] text-[#ff4d4d]",
        pressed &&
          (legit
            ? "bg-[#3DDC97]/15 shadow-[0_0_24px_rgba(61,220,151,0.35)]"
            : "bg-[#ff4d4d]/15 shadow-[0_0_24px_rgba(255,77,77,0.35)]"),
      )}
    >
      {label}
    </button>
  );
}
