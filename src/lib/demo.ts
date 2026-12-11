import type { Choice, Post } from "@/lib/rules";

export const RESET_DEMO_EVENT = "knowskin-reset";
export const RESET_DEMO_FLAG = "knowskin-start";
export const LOCAL_VOTER_ID = "local-demo";

const STORAGE_KEY = "knowskin-demo";

const claims: Array<Pick<Post, "id" | "caption" | "source_url" | "correct_choice">> = [
  {
    id: "ocean-water",
    caption:
      "TikTok @iminlovewithcountryboys1: pov, you stole some ocean water to wash your face with to try to help clear it up.",
    source_url: "/claims/ocean-water.png",
    correct_choice: "fake",
  },
  {
    id: "toothpaste",
    caption: "TikTok @brooke.albarran: overnight, put toothpaste on your pimples.",
    source_url: "/claims/toothpaste.png",
    correct_choice: "fake",
  },
  {
    id: "painkiller-paste",
    caption:
      "TikTok @josiewhite: crush ibuprofen, Advil, or aspirin, add water to make a paste, leave it on for 15 minutes, and wash it off.",
    source_url: "/claims/painkiller-paste.png",
    correct_choice: "fake",
  },
];

type Store = {
  votes: Record<string, Choice>;
  likes: string[];
};

function emptyStore(): Store {
  return { votes: {}, likes: [] };
}

function readStore(): Store {
  if (typeof window === "undefined") return emptyStore();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<Store>;
    const votes: Record<string, Choice> = {};
    for (const [id, choice] of Object.entries(parsed.votes ?? {})) {
      if (choice === "legit" || choice === "fake") votes[id] = choice;
    }
    const likes = Array.isArray(parsed.likes)
      ? parsed.likes.filter((id): id is string => typeof id === "string")
      : [];
    return { votes, likes };
  } catch {
    return emptyStore();
  }
}

function writeStore(store: Store) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

export function samplePosts(): Post[] {
  const store = readStore();
  const created = "2026-12-10T23:00:00.000Z";
  return claims.map((claim) => ({
    id: claim.id,
    caption: claim.caption,
    source_kind: "image",
    source_url: claim.source_url,
    video_path: null,
    correct_choice: claim.correct_choice,
    created_at: created,
    author_id: "samples",
    author: { username: "samples" },
    votes: store.votes[claim.id]
      ? [{ user_id: LOCAL_VOTER_ID, choice: store.votes[claim.id] }]
      : [],
    likes: store.likes.includes(claim.id) ? [{ user_id: LOCAL_VOTER_ID }] : [],
  }));
}

export function saveLocalVote(postId: string, choice: Choice) {
  const store = readStore();
  store.votes[postId] = choice;
  writeStore(store);
}

export function toggleLocalLike(postId: string) {
  const store = readStore();
  store.likes = store.likes.includes(postId)
    ? store.likes.filter((id) => id !== postId)
    : [...store.likes, postId];
  writeStore(store);
}

export function clearLocalDemo() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
}

export function localScore() {
  const store = readStore();
  let points = 0;
  let votesCast = 0;
  for (const claim of claims) {
    const choice = store.votes[claim.id];
    if (!choice) continue;
    votesCast += 1;
    if (choice === claim.correct_choice) points += 1;
  }
  return { points, votesCast };
}
