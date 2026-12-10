# KnowSkin

Tackling dermatology health misinformation, one scroll at a time.

KnowSkin is a gamified dermatology education platform. People scroll a full-screen feed of claims, vote **LEGIT** or **FAKE**, and earn a point when their vote matches the current strict majority. A tie awards nothing. Points move if the majority changes. Community votes are not a medical diagnosis.

Users post a Reddit link, an X link, or a video. Row level security lets anyone read the public feed. Only the signed-in person can publish their posts, cast their vote, and like as themselves.

## Accounts

Sign up with an email, a username, and a password. Passwords must be longer than 6 characters and include a number and a special character. Supabase Auth hashes the password. KnowSkin stores the username in `profiles` and never stores the password itself.

## Run it locally

```bash
npm install
npm run dev
```

The app talks to the Supabase project at `https://uzpyhpgspkmzvtibvlww.supabase.co`. The public publishable key is the client key. Override it with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` if you point the app at another project.

## Stack

- Frontend: Next.js
- Backend: Supabase
- Database: PostgreSQL
- Authentication: Supabase Auth
