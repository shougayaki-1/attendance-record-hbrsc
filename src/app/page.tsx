import { createClient } from "@/utils/supabase/server";
import { LandingPage } from "@/components/landing-page";
import { Suspense } from "react";
import { DashboardEvents } from "@/app/_components/dashboard-events";
import { DashboardAnnouncements } from "@/app/_components/dashboard-announcements";
import { DashboardListSkeleton } from "@/components/skeletons";
import Link from "next/link";

export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // 未ログイン時はLPを表示
  if (!user) {
    return <LandingPage />;
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 p-4 md:p-8">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-semibold text-slate-800">ホーム</h1>
        <Link href="/settings?tab=family" className="text-sm min-h-11 content-center text-primary hover:underline">家族・連携</Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Suspense fallback={<DashboardListSkeleton />}>
          <DashboardEvents />
        </Suspense>

        <Suspense fallback={<DashboardListSkeleton />}>
          <DashboardAnnouncements />
        </Suspense>
      </div>
    </div>
  );
}

