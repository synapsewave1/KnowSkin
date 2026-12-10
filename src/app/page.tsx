import { Suspense } from "react";
import { Feed, FeedFallback } from "@/components/feed";

export default function HomePage() {
  return (
    <Suspense fallback={<FeedFallback />}>
      <Feed />
    </Suspense>
  );
}
