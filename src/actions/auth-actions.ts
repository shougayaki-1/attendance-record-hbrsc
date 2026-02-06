"use server";

import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { loginSchema, signupSchema, passwordSchema, emailSchema, profileSchema } from "@/lib/schemas";
import { logActivity } from "@/lib/logger"; // ★追加: ログ機能
import { verifyTurnstileToken } from "@/lib/turnstile"; // ★追加: Bot検証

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
export async function loginWithGoogle(formData: FormData) {
    const supabase = await createClient();

    const next = formData.get("next") as string || "/";

    // redirectTo は必ず絶対パスにする
    const callbackUrl = new URL("/auth/callback", BASE_URL);
    callbackUrl.searchParams.set("next", next);

    const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
            redirectTo: callbackUrl.toString(),
            queryParams: { access_type: 'offline', prompt: 'consent' },
        },
    });

    if (error) {
        console.error("Google Login Error:", error);
        // ★追加: エラーログ
        await logActivity({ 
            action: "login_google_error", 
            status: "failure", 
            error: error.message 
        });
        redirect("/login?error=google_auth_failed");
    }

    if (data.url) redirect(data.url);
}

// --- メールログイン ---
export async function login(formData: FormData): Promise<ActionResponse> {
    // ★追加: Bot対策チェック
    const token = formData.get("cf-turnstile-response") as string;
    if (!(await verifyTurnstileToken(token))) {
        await logActivity({ action: "login_bot_detected", status: "warning" });
        return { error: "セキュリティチェックに失敗しました。もう一度お試しください。" };
    }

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

    const { data, error } = await supabase.auth.signInWithPassword({
        email: validated.data.email,
        password: validated.data.password
    });

    if (error) {
        // ★追加: 失敗ログ
        await logActivity({ 
            action: "login_failed", 
            status: "failure", 
            error: error.message,
            details: { email: validated.data.email }
        });
        return { error: "メールアドレスまたはパスワードが間違っています" };
    }

    // ★追加: 成功ログ
    await logActivity({ 
        action: "login_success", 
        userId: data.user.id, 
        status: "success" 
    });

    revalidatePath("/", "layout");
    return { success: true };
}

// --- 新規登録 ---
export async function signup(formData: FormData): Promise<ActionResponse> {
    // ★追加: Bot対策チェック
    const token = formData.get("cf-turnstile-response") as string;
    if (!(await verifyTurnstileToken(token))) {
        await logActivity({ action: "signup_bot_detected", status: "warning" });
        return { error: "セキュリティチェックに失敗しました。もう一度お試しください。" };
    }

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

    const { data, error } = await supabase.auth.signUp({
        email: validated.data.email,
        password: validated.data.password,
        options: { emailRedirectTo: `${BASE_URL}/auth/callback` }
    });

    if (error) {
        // ★追加: 失敗ログ
        await logActivity({ 
            action: "signup_failed", 
            status: "failure", 
            error: error.message,
            details: { email: validated.data.email }
        });
        return { error: error.message };
    }

    // ★追加: 成功ログ
    await logActivity({ 
        action: "signup_success", 
        userId: data.user?.id, 
        status: "success",
        details: { email: validated.data.email }
    });

    return { success: true };
}

// --- ログアウト ---
export async function signOut() {
    const supabase = await createClient();
    
    // ★追加: ログアウトログ（セッションがあるうちにID取得）
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
        await logActivity({ 
            action: "logout", 
            userId: user.id, 
            status: "success" 
        });
    }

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

    if (error) {
        // ★追加: エラーログ
        await logActivity({ 
            action: "password_reset_request_failed", 
            status: "failure", 
            error: error.message 
        });
        return { error: error.message };
    }

    // ★追加: 成功ログ
    await logActivity({ 
        action: "password_reset_request", 
        status: "success",
        details: { email: validated.data.email } // セキュリティ上、メールアドレスを記録するかは要検討
    });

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

    const { data, error } = await supabase.auth.updateUser({ password: validated.data.password });

    if (error) {
        await logActivity({ 
            action: "password_update_failed", 
            status: "failure", 
            error: error.message 
        });
        return { error: error.message };
    }

    await logActivity({ 
        action: "password_update_success", 
        userId: data.user.id, 
        status: "success" 
    });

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

    const { data, error } = await supabase.auth.updateUser(
        { email: validated.data.email },
        { emailRedirectTo: `${BASE_URL}/profile` }
    );

    if (error) {
        await logActivity({ 
            action: "email_update_failed", 
            status: "failure", 
            error: error.message 
        });
        return { error: error.message };
    }

    await logActivity({ 
        action: "email_update_request", 
        userId: data.user.id, 
        status: "success",
        details: { newEmail: validated.data.email }
    });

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

    const { data: currentProfile } = await supabase.from("profiles").select("avatar_url").eq("id", user.id).single();

    const updates = {
        id: user.id,
        email: user.email,
        name: validated.data.name,
        avatar_url: avatarUrl || null,
    };

    const { error } = await supabase.from("profiles").upsert(updates).eq("id", user.id);

    if (error) {
        console.error("Profile update error:", error);
        await logActivity({ 
            action: "profile_update_failed", 
            userId: user.id, 
            status: "failure", 
            error: error.message 
        });
        return { error: "更新に失敗しました: " + error.message };
    }

    if (currentProfile?.avatar_url && currentProfile.avatar_url !== avatarUrl) {
        try {
            const match = currentProfile.avatar_url.match(/\/images\/(.+)$/);
            const path = match ? match[1] : null;
            if (path) await supabase.storage.from("images").remove([path]);
        } catch (e) {
            console.error("Failed to clean up old avatar", e);
        }
    }

    await logActivity({ 
        action: "profile_update_success", 
        userId: user.id, 
        status: "success" 
    });

    revalidatePath("/profile");
    return { success: true };
}