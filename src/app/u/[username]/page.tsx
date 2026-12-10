import { Suspense } from "react";
import { PublicProfile } from "@/components/profile-view";

export default function UserPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center text-sm text-white/50">
          Loading profile…
        </div>
      }
    >
      <ResolvedProfile params={params} />
    </Suspense>
  );
}

async function ResolvedProfile({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  return <PublicProfile username={decodeURIComponent(username)} />;
}
