"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/components/auth-provider";
import { getSupabase } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/public";
import { sourceLabel, type SourceKind } from "@/lib/rules";
import { cn } from "cn";

const kinds: SourceKind[] = ["reddit", "x", "video"];
const maxBytes = 50 * 1024 * 1024;

export function CreatePost() {
  const { ready, user } = useAuth();
  const router = useRouter();
  const [kind, setKind] = useState<SourceKind>("reddit");
  const [caption, setCaption] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [showLink, setShowLink] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (!ready) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-white/50">
        Loading…
      </div>
    );
  }

  if (!isSupabaseConfigured()) {
    return (
      <div className="flex h-full flex-col justify-center px-6">
        <h1 className="font-[family-name:var(--font-display)] text-4xl text-[#f4f0e6]">
          Sample feed
        </h1>
        <p className="mt-3 text-sm leading-6 text-white/60">
          New posts need the connected backend. The sample claims are already on the home feed.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex h-11 items-center justify-center rounded-lg bg-[#f4f0e6] px-4 text-sm font-medium text-black"
        >
          Back to the feed
        </Link>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex h-full flex-col justify-center px-6">
        <h1 className="font-[family-name:var(--font-display)] text-4xl text-[#f4f0e6]">
          Post a claim
        </h1>
        <p className="mt-3 text-sm leading-6 text-white/60">
          Log in to add a Reddit post, an X post, or a video to the feed.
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

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!user) return;
    setError(null);
    const claim = caption.trim();
    const url = kind === "video" && !showLink ? "" : sourceUrl.trim();
    if (claim.length < 1 || claim.length > 500) {
      setError("Write a claim between 1 and 500 characters.");
      return;
    }
    if ((kind === "reddit" || kind === "x") && !url) {
      setError(`Add the ${sourceLabel(kind)} link.`);
      return;
    }
    if (kind === "video" && !file) {
      setError("Choose a video to upload.");
      return;
    }
    if (url && !isHttpUrl(url)) {
      setError("Links need to start with http:// or https://.");
      return;
    }
    if (url && kind === "reddit" && !/reddit\.com|redd\.it/i.test(url)) {
      setError("Use a reddit.com or redd.it link.");
      return;
    }
    if (url && kind === "x" && !isXHost(hostish(url))) {
      setError("Use an x.com, twitter.com, or t.co link.");
      return;
    }
    if (file && file.size > maxBytes) {
      setError("Videos need to be 50 MB or smaller.");
      return;
    }
    if (file && !file.type.startsWith("video/")) {
      setError("That file isn’t a video.");
      return;
    }

    setPending(true);
    const supabase = getSupabase();
    let videoPath: string | null = null;
    if (file) {
      const extension = extensionFor(file);
      videoPath = `${user.id}/${crypto.randomUUID()}.${extension}`;
      const uploaded = await supabase.storage
        .from("post-videos")
        .upload(videoPath, file, { contentType: file.type, upsert: false });
      if (uploaded.error) {
        setPending(false);
        setError(uploaded.error.message);
        return;
      }
    }

    const inserted = await supabase.from("posts").insert({
      author_id: user.id,
      caption: claim,
      source_kind: kind,
      source_url: url || null,
      video_path: videoPath,
    });
    if (inserted.error) {
      if (videoPath) {
        await supabase.storage.from("post-videos").remove([videoPath]);
      }
      setPending(false);
      setError(inserted.error.message);
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="h-full overflow-y-auto px-6 py-8">
      <h1 className="font-[family-name:var(--font-display)] text-4xl text-[#f4f0e6]">
        New claim
      </h1>
      <p className="mt-2 text-sm leading-6 text-white/55">
        You don’t set the answer. The feed votes LEGIT or FAKE.
      </p>
      <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-2">
          {kinds.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setKind(item)}
              className={cn(
                "h-10 rounded-full border text-xs tracking-[0.14em] uppercase",
                kind === item
                  ? "border-[#f4f0e6] bg-[#f4f0e6] text-black"
                  : "border-white/15 text-white/70",
              )}
            >
              {sourceLabel(item)}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="caption" className="text-white/80">
            Claim
          </Label>
          <textarea
            id="caption"
            required
            maxLength={500}
            value={caption}
            onChange={(event) => setCaption(event.target.value)}
            placeholder="What is the dermatology claim?"
            className="min-h-28 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white outline-none focus-visible:border-white/40"
          />
          <p className="text-right text-[11px] text-white/40">{caption.length}/500</p>
        </div>
        {kind !== "video" || showLink ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="source-url" className="text-white/80">
              {kind === "video" ? "Optional link" : "Link"}
            </Label>
            <Input
              id="source-url"
              type="url"
              inputMode="url"
              placeholder="https://"
              value={sourceUrl}
              onChange={(event) => setSourceUrl(event.target.value)}
              className="h-11 border-white/15 bg-white/5 text-white"
              required={kind !== "video"}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowLink(true)}
            className="self-start text-xs text-white/50 underline"
          >
            Add an optional link
          </button>
        )}
        <div className="flex flex-col gap-2">
          <Label htmlFor="video" className="text-white/80">
            {kind === "video" ? "Video" : "Optional video"}
          </Label>
          <input
            id="video"
            type="file"
            accept="video/mp4,video/webm,video/quicktime,video/ogg"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            className="text-sm text-white/70 file:mr-3 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-white"
          />
          <p className="text-[11px] text-white/40">MP4, WebM, or MOV. 50 MB max.</p>
        </div>
        {error ? <p className="text-sm text-[#ff8d8d]">{error}</p> : null}
        <Button
          type="submit"
          disabled={pending}
          className="h-11 bg-[#f4f0e6] text-black hover:bg-[#f4f0e6]/90"
        >
          {pending ? "Posting…" : "Post to the feed"}
        </Button>
      </form>
    </div>
  );
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function hostish(value: string) {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
}

function isXHost(host: string) {
  return host === "x.com" || host === "twitter.com" || host === "t.co" || host.endsWith(".x.com") || host.endsWith(".twitter.com");
}

function extensionFor(file: File) {
  if (file.type === "video/webm") return "webm";
  if (file.type === "video/quicktime") return "mov";
  if (file.type === "video/ogg") return "ogv";
  return "mp4";
}
