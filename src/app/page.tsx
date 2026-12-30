import Link from 'next/link';
import { createClient } from "@/utils/supabase/server";
import { LandingPage } from "@/components/landing-page";
import { Suspense } from "react";
import { DashboardEvents } from "@/app/_components/dashboard-events";
import { DashboardAnnouncements } from "@/app/_components/dashboard-announcements";
import { DashboardListSkeleton } from "@/components/skeletons";
import { ConnectActionDialog } from "@/components/connect-action-dialog"; // ★新規コンポーネント

export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // 未ログイン時はLPを表示
  if (!user) {
    return <LandingPage />;
  }

  // ★追加: 家族IDを取得してダイアログに渡す（家族招待機能のため）
  const { data: familyUser } = await supabase
    .from("family_users")
    .select("family_id")
    .eq("user_id", user.id)
    .single();

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-24 p-4 md:p-8">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-extrabold text-slate-800">ホーム</h1>
        {/* ★変更: 統合ダイアログを使用 */}
        <ConnectActionDialog familyId={familyUser?.family_id} />
      </div>

      <Link href="/attendance-next" className="block rounded-xl border bg-white p-4 font-semibold text-blue-800 hover:underline">
        新しいチームで出欠を管理する
      </Link>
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

