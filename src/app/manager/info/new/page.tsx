import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { CreateInfoForm } from "./create-info-form";

export default async function CreateInformationPage() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: teamAdminRecords } = await supabase
        .from("team_admins")
        .select("teams(id, name)")
        .eq("user_id", user.id);

    const adminTeams = teamAdminRecords?.map((record: any) => record.teams).filter(Boolean) || [];

    if (adminTeams.length === 0) {
        return (
            <div className="p-8 text-center">
                <h2 className="text-xl font-bold text-red-600">権限がありません</h2>
                <p className="text-gray-500">お知らせを作成できるチームの管理者ではありません。</p>
            </div>
        );
    }

    return (
        <div className="max-w-2xl mx-auto py-6">
            <CreateInfoForm teams={adminTeams} />
        </div>
    );
}