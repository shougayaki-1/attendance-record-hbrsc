"use server";

import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { loginSchema, signupSchema, passwordSchema, emailSchema, profileSchema } from "@/lib/schemas";

export type ActionResponse = {
    success?: boolean;
    error?: string;
    fieldErrors?: Record<string, string[]>;
};

const getBaseUrl = () => {
    if (process.env.NEXT_PUBLIC_BASE_URL) return process.env.NEXT_PUBLIC_BASE_URL;
    if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
    return 'http://localhost:3000';
};

const BASE_URL = getBaseUrl();

// --- Googleログイン ---
export async function loginWithGoogle() {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
            redirectTo: `${BASE_URL}/auth/callback`,
            queryParams: { access_type: 'offline', prompt: 'consent' },
        },
    });
    if (error) { console.error("Google Login Error:", error); redirect("/login?error=google_auth_failed"); }
    if (data.url) redirect(data.url);
}

// --- メールログイン ---
export async function login(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const rawData = {
        email: formData.get("email"),
        password: formData.get("password"),
    };

    const validated = loginSchema.safeParse(rawData);
    if (!validated.success) {
        return {
            error: "入力内容を確認してください",
            fieldErrors: validated.error.flatten().fieldErrors as Record<string, string[]>
        };
    }

    const { error } = await supabase.auth.signInWithPassword({
        email: validated.data.email,
        password: validated.data.password
    });

    if (error) return { error: "メールアドレスまたはパスワードが間違っています" };

    revalidatePath("/", "layout");
    return { success: true };
}

// --- 新規登録 ---
export async function signup(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const rawData = {
        email: formData.get("email"),
        password: formData.get("password"),
    };

    const validated = signupSchema.safeParse(rawData);
    if (!validated.success) {
        return {
            error: "入力内容を確認してください",
            fieldErrors: validated.error.flatten().fieldErrors as Record<string, string[]>
        };
    }

    const { error } = await supabase.auth.signUp({
        email: validated.data.email,
        password: validated.data.password,
        options: { emailRedirectTo: `${BASE_URL}/auth/callback` }
    });

    if (error) return { error: error.message };

    return { success: true };
}

// --- ログアウト ---
export async function signOut() {
    const supabase = await createClient();
    await supabase.auth.signOut();
    redirect("/login");
}

// --- パスワードリセットメール送信 ---
export async function forgotPassword(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const rawData = { email: formData.get("email") };

    const validated = emailSchema.safeParse(rawData);
    if (!validated.success) {
        return { fieldErrors: validated.error.flatten().fieldErrors as Record<string, string[]> };
    }

    const { error } = await supabase.auth.resetPasswordForEmail(validated.data.email, {
        redirectTo: `${BASE_URL}/auth/callback?next=/reset-password`,
    });

    if (error) return { error: error.message };
    return { success: true };
}

// --- パスワード更新 ---
export async function updatePassword(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const rawData = { password: formData.get("password") };

    const validated = passwordSchema.safeParse(rawData);
    if (!validated.success) {
        return { fieldErrors: validated.error.flatten().fieldErrors as Record<string, string[]> };
    }

    const { error } = await supabase.auth.updateUser({ password: validated.data.password });

    if (error) return { error: error.message };

    revalidatePath("/", "layout");
    return { success: true };
}

// --- メールアドレス変更 ---
export async function updateEmail(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const rawData = { email: formData.get("email") };

    const validated = emailSchema.safeParse(rawData);
    if (!validated.success) {
        return { fieldErrors: validated.error.flatten().fieldErrors as Record<string, string[]> };
    }

    const { error } = await supabase.auth.updateUser(
        { email: validated.data.email },
        { emailRedirectTo: `${BASE_URL}/profile` }
    );

    if (error) return { error: error.message };

    return { success: true };
}

// --- プロフィール更新 ---
export async function updateProfile(formData: FormData): Promise<ActionResponse> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Unauthorized" };

    const rawData = { name: formData.get("name") };
    const avatarUrl = formData.get("avatarUrl") as string;

    const validated = profileSchema.safeParse(rawData);
    if (!validated.success) {
        return { fieldErrors: validated.error.flatten().fieldErrors as Record<string, string[]> };
    }

    // 古いアバターの削除用
    const { data: currentProfile } = await supabase.from("profiles").select("avatar_url").eq("id", user.id).single();

    // ★修正: upsert を使用して、レコードがなければ作成、あれば更新する
    // プロフィールが存在しない場合でも、id と email (user.email) は必須
    const updates = {
        id: user.id,
        email: user.email, // emailも念のため更新対象に
        name: validated.data.name,
        avatar_url: avatarUrl || null,
        updated_at: new Date().toISOString() // DBにカラムがある場合。なければ無視されるかエラーになるので注意。schema確認推奨。
        // profilesテーブルの定義上、created_atはあるがupdated_atはない場合が多い。
        // migrationを見ると updated_at は定義されていないようなので、削除します。
    };

    // updated_at を除外したオブジェクトを作成
    const { updated_at, ...profileData } = updates;

    const { error } = await supabase.from("profiles").upsert(profileData).eq("id", user.id);

    if (error) {
        console.error("Profile update error:", error);
        return { error: "更新に失敗しました: " + error.message };
    }

    // 画像差し替え時の削除処理
    if (currentProfile?.avatar_url && currentProfile.avatar_url !== avatarUrl) {
        try {
            const match = currentProfile.avatar_url.match(/\/images\/(.+)$/);
            const path = match ? match[1] : null;
            if (path) await supabase.storage.from("images").remove([path]);
        } catch (e) {
            console.error("Failed to clean up old avatar", e);
        }
    }

    revalidatePath("/profile");
    return { success: true };
}