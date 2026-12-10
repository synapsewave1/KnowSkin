export type Choice = "legit" | "fake";
export type SourceKind = "reddit" | "x" | "video" | "image";

export type Vote = { user_id: string; choice: Choice };
export type LikeRow = { user_id: string };

export type Post = {
  id: string;
  caption: string;
  source_kind: SourceKind;
  source_url: string | null;
  video_path: string | null;
  correct_choice: Choice | null;
  created_at: string;
  author_id: string;
  author: { username: string } | null;
  votes: Vote[];
  likes: LikeRow[];
};

const USERNAME = /^[A-Za-z0-9_]{3,20}$/;

export function usernameOk(value: string) {
  return USERNAME.test(value);
}

export function passwordChecks(value: string) {
  return {
    length: value.length > 6,
    number: /\d/.test(value),
    special: /[^A-Za-z0-9]/.test(value),
  };
}

export function passwordOk(value: string) {
  const checks = passwordChecks(value);
  return checks.length && checks.number && checks.special;
}

export function tally(votes: Vote[]) {
  let legit = 0;
  let fake = 0;
  for (const vote of votes) {
    if (vote.choice === "legit") legit += 1;
    else fake += 1;
  }
  const majority: Choice | null =
    legit > fake ? "legit" : fake > legit ? "fake" : null;
  return { legit, fake, majority };
}

export function scoredAnswer(
  correctChoice: Choice | null,
  majority: Choice | null,
) {
  return correctChoice ?? majority;
}

export function earnsPoint(choice: Choice | null, answer: Choice | null) {
  return choice !== null && answer !== null && choice === answer;
}

export function sourceLabel(kind: SourceKind) {
  if (kind === "reddit") return "Reddit";
  if (kind === "x") return "X";
  if (kind === "image") return "Image";
  return "Video";
}

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function youtubeId(url: string) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    if (host === "youtu.be") return parsed.pathname.slice(1).split("/")[0] || null;
    if (host === "youtube.com" || host === "m.youtube.com") {
      return parsed.searchParams.get("v");
    }
  } catch {
    return null;
  }
  return null;
}

type RawPost = Omit<Post, "author" | "votes" | "likes"> & {
  author: { username: string } | { username: string }[] | null;
  votes: Vote[] | null;
  likes: LikeRow[] | null;
};

export function normalizePost(row: RawPost): Post {
  const author = Array.isArray(row.author) ? (row.author[0] ?? null) : row.author;
  return {
    ...row,
    author,
    votes: row.votes ?? [],
    likes: row.likes ?? [],
  };
}

export const POST_SELECT = `
  id, caption, source_kind, source_url, video_path, correct_choice, created_at, author_id,
  author:profiles!posts_author_id_fkey ( username ),
  votes ( user_id, choice ),
  likes ( user_id )
`;
