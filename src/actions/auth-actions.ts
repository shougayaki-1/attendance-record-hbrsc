"use server";

import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

// --- Googleログイン ---
export async function loginWithGoogle() {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
            // ログイン後のリダイレクト先 (本番環境のURLに合わせて自動調整されます)
            redirectTo: `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/auth/callback`,
            queryParams: {
                access_type: 'offline',
                prompt: 'consent',
            },
        },
    });

    if (error) {
        console.error("Google Login Error:", error);
        redirect("/login?error=google_auth_failed");
    }

    if (data.url) {
        redirect(data.url);
    }
}

// --- メールログイン ---
export async function login(formData: FormData) {
    const supabase = await createClient();
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
        return { error: error.message };
    }

    revalidatePath("/", "layout");
    redirect("/");
}

// --- 新規登録 ---
export async function signup(formData: FormData) {
    const supabase = await createClient();
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    const { error } = await supabase.auth.signUp({ email, password });

    if (error) {
        return { error: error.message };
    }

    revalidatePath("/", "layout");
    redirect("/");
}

// --- ログアウト ---
export async function signOut() {
    const supabase = await createClient();
    await supabase.auth.signOut();
    redirect("/login");
}

// --- パスワードリセットメール送信 ---
export async function forgotPassword(formData: FormData) {
    const supabase = await createClient();
    const email = formData.get("email") as string;

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
        // リセット画面へのリダイレクトURL
        redirectTo: `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/auth/callback?next=/reset-password`,
    });

    if (error) {
        return { error: error.message };
    }
    return { success: true };
}

// --- パスワード更新 (リセット後の画面で使用) ---
export async function updatePassword(formData: FormData) {
    const supabase = await createClient();
    const password = formData.get("password") as string;

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
        return { error: error.message };
    }

    revalidatePath("/", "layout");
    redirect("/");
}

// --- メールアドレス変更 ---
export async function updateEmail(formData: FormData) {
    const supabase = await createClient();
    const email = formData.get("email") as string;

    // セキュリティのため、新旧両方のアドレスに確認メールが飛びます
    const { error } = await supabase.auth.updateUser({ email });

    if (error) {
        throw new Error(error.message);
    }

    revalidatePath("/profile");
}