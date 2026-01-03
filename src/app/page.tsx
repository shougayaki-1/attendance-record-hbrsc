import { createClient } from "@/utils/supabase/server";
import { LandingPage } from "@/components/landing-page";
import { ClaimMemberDialog } from "@/app/family/claim-dialog";
import { Suspense } from "react";
import { DashboardEvents } from "@/app/_components/dashboard-events";
import { DashboardAnnouncements } from "@/app/_components/dashboard-announcements";
import { DashboardListSkeleton } from "@/components/skeletons";

export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // 未ログイン時はLPを表示
  if (!user) {
    return <LandingPage />;
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-24 p-4 md:p-8">
      <div className="flex justify-between items-center">
        {/* 修正: Overview -> ホーム */}
        <h1 className="text-3xl font-extrabold text-slate-800">ホーム</h1>
        <ClaimMemberDialog />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* イベント一覧（上位5件） */}
        <Suspense fallback={<DashboardListSkeleton />}>
          <DashboardEvents />
        </Suspense>

        {/* お知らせ一覧（上位5件） */}
        <Suspense fallback={<DashboardListSkeleton />}>
          <DashboardAnnouncements />
        </Suspense>
      </div>
    </div>
  );
}