"use server";

import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

// チーム作成 (これだけ残す)
export async function createTeam(formData: FormData) {
    const supabase = await createClient();

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        redirect("/login");
    }

    const name = formData.get("name") as string;
    const category = formData.get("category") as "school" | "general";

    const { data: team, error } = await supabase
        .from("teams")
        .insert({
            name,
            category,
            owner_id: user.id,
        })
        .select()
        .single();

    if (error) {
        console.error("Create Team Error:", error);
        throw new Error("チーム作成に失敗しました");
    }

    revalidatePath("/");
    redirect(`/teams/${team.id}/dashboard`); // ★リダイレクト先を新しいダッシュボードに合わせて修正
}