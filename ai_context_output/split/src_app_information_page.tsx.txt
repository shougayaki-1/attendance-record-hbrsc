import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DashboardListSkeleton } from "@/components/skeletons";
import { AnnouncementsListContainer } from "@/app/_components/announcements-list-container";

export default async function InformationListPage({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const params = await searchParams;
    const page = typeof params.page === "string" ? Number(params.page) : 1;
    const per_page = typeof params.per_page === "string" ? Number(params.per_page) : 10;

    return (
        <div className="max-w-4xl mx-auto space-y-6 pb-20 p-4 md:p-8">
            <div className="bg-white p-6 rounded-2xl shadow-soft border-0">
                {/* 修正: Inbox -> お知らせ */}
                <h1 className="text-2xl font-poppins font-extrabold text-slate-800">お知らせ</h1>
                <p className="text-slate-500 text-sm mt-1">チームからのお知らせ一覧</p>
            </div>

            <Suspense fallback={<DashboardListSkeleton />}>
                <AnnouncementsListContainer page={page} per_page={per_page} />
            </Suspense>
        </div>
    );
}