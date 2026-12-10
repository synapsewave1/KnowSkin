# KnowSkin

KnowSkin is a full-screen feed for dermatology claims. People post a Reddit link, an X link, or a video. Everyone else scrolls and calls each post **LEGIT** or **FAKE**.

There is no official answer. A vote is worth **1 point** when it matches the current strict majority. A tie awards nothing. Points move if the majority changes. Community votes are not a medical diagnosis.

## Accounts

Sign up with an email, a username, and a password. Passwords must be longer than 6 characters and include a number and a special character. Supabase Auth hashes the password. KnowSkin stores the username in `profiles` and never stores the password itself.

Row level security lets anyone read the public feed. Only the signed-in person can publish their posts, cast their vote, and like as themselves. Videos upload into a folder named with that person’s id.

## Run it locally

```bash
npm install
npm run dev
```

The app talks to the Supabase project at `https://uzpyhpgspkmzvtibvlww.supabase.co`. The public publishable key is the client key. Override it with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` if you point the app at another project.
