"use server";

import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

// ベースURLの取得ロジックを強化 (Vercel環境とカスタム環境変数を考慮)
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
    return { success: true };
}

// --- 新規登録 ---
export async function signup(formData: FormData) {
    const supabase = await createClient();
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
            emailRedirectTo: `${BASE_URL}/auth/callback`
        }
    });

    if (error) {
        return { error: error.message };
    }

    return { success: true };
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
        redirectTo: `${BASE_URL}/auth/callback?next=/reset-password`,
    });

    if (error) {
        return { error: error.message };
    }
    return { success: true };
}

// --- パスワード更新 ---
export async function updatePassword(formData: FormData) {
    const supabase = await createClient();
    const password = formData.get("password") as string;

    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
        return { error: error.message };
    }

    revalidatePath("/", "layout");
    return { success: true };
}

// --- メールアドレス変更 ---
export async function updateEmail(formData: FormData) {
    const supabase = await createClient();
    const email = formData.get("email") as string;

    const { error } = await supabase.auth.updateUser(
        { email },
        { emailRedirectTo: `${BASE_URL}/profile` }
    );

    if (error) {
        return { error: error.message };
    }

    return { success: true };
}