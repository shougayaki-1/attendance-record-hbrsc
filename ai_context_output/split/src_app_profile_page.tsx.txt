"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { updateEmail } from "@/actions/auth-actions"; // ★追加: メール変更アクション
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Loader2, User, Lock, LogOut, ArrowLeft, Moon, Sun, Laptop, Mail } from "lucide-react";
import { toast } from "sonner";
import { useTheme } from "next-themes";

export default function ProfilePage() {
    const router = useRouter();
    const supabase = createClient();
    const { setTheme, theme } = useTheme();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // ユーザー情報
    const [userId, setUserId] = useState("");
    const [email, setEmail] = useState("");
    const [name, setName] = useState("");
    const [role, setRole] = useState("");

    // メール変更用
    const [newEmail, setNewEmail] = useState("");

    // パスワード変更用
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    useEffect(() => {
        fetchProfile();
    }, []);

    const fetchProfile = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                router.push("/login");
                return;
            }
            setUserId(user.id);
            setEmail(user.email || "");

            const { data: profile } = await supabase
                .from("profiles")
                .select("name, role")
                .eq("id", user.id)
                .single();

            if (profile) {
                setName(profile.name);
                setRole(profile.role);
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    // プロフィール更新 (名前・パスワード)
    const handleUpdateProfile = async () => {
        if (!name.trim()) {
            toast.error("名前を入力してください");
            return;
        }

        if (newPassword || confirmPassword) {
            if (newPassword.length < 6) {
                toast.error("パスワードは6文字以上で設定してください");
                return;
            }
            if (newPassword !== confirmPassword) {
                toast.error("パスワードが一致しません");
                return;
            }
        }

        setSaving(true);
        try {
            // プロフィールの更新
            const { error: profileError } = await supabase
                .from("profiles")
                .update({ name: name })
                .eq("id", userId);

            if (profileError) throw profileError;

            // パスワードの更新
            if (newPassword) {
                const { error: authError } = await supabase.auth.updateUser({
                    password: newPassword
                });
                if (authError) throw authError;
            }

            toast.success("プロフィールを更新しました");
            setNewPassword("");
            setConfirmPassword("");
        } catch (error: any) {
            toast.error("更新に失敗しました: " + error.message);
        } finally {
            setSaving(false);
        }
    };

    // メールアドレス変更
    const handleUpdateEmail = async () => {
        if (!newEmail.trim()) return;
        setSaving(true);
        try {
            const formData = new FormData();
            formData.append("email", newEmail);
            await updateEmail(formData);

            toast.success("確認メールを送信しました。新旧両方のアドレスで承認してください。", {
                duration: 5000,
            });
            setNewEmail("");
        } catch (e: any) {
            toast.error("メール変更エラー: " + e.message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return <div className="flex justify-center items-center h-screen"><Loader2 className="animate-spin h-8 w-8 text-primary" /></div>;
    }

    return (
        <div className="min-h-screen bg-background pb-20">
            {/* ヘッダー */}
            <div className="bg-card border-b px-6 py-4 sticky top-0 z-10 flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={() => router.back()}>
                    <ArrowLeft className="h-5 w-5 text-muted-foreground" />
                </Button>
                <h1 className="text-xl font-bold text-foreground">アカウント設定</h1>
            </div>

            <div className="max-w-2xl mx-auto p-4 md:p-8 space-y-6">

                {/* 1. 基本情報 */}
                <Card className="border-0 shadow-soft rounded-2xl">
                    <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <User className="h-5 w-5 text-primary" /> 基本情報
                        </CardTitle>
                        <CardDescription>アプリ内での表示名などを設定します。</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid gap-2">
                            <Label>メールアドレス</Label>
                            <Input value={email} disabled className="bg-muted rounded-xl" />
                        </div>
                        <div className="grid gap-2">
                            <Label>氏名</Label>
                            <Input value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl" />
                        </div>
                        <div className="grid gap-2">
                            <Label>権限</Label>
                            <div className="flex">
                                <Badge variant="secondary" className="rounded-md px-3 py-1 text-sm font-normal">
                                    {role === 'owner' ? 'オーナー' : role === 'manager' ? '管理者' : 'スタッフ/メンバー'}
                                </Badge>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* 2. メールアドレス変更 */}
                <Card className="border-0 shadow-soft rounded-2xl">
                    <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Mail className="h-5 w-5 text-primary" /> メールアドレス変更
                        </CardTitle>
                        <CardDescription>変更するには、新旧両方のメールアドレスに届く確認リンクをクリックする必要があります。</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid gap-2">
                            <Label>新しいメールアドレス</Label>
                            <div className="flex gap-2">
                                <Input
                                    value={newEmail}
                                    onChange={(e) => setNewEmail(e.target.value)}
                                    placeholder="new@example.com"
                                    className="rounded-xl"
                                />
                                <Button
                                    onClick={handleUpdateEmail}
                                    disabled={saving || !newEmail}
                                    className="rounded-xl"
                                >
                                    変更
                                </Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* 3. 外観設定 (テーマ切り替え) */}
                <Card className="border-0 shadow-soft rounded-2xl">
                    <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Moon className="h-5 w-5 text-primary" /> 外観設定
                        </CardTitle>
                        <CardDescription>アプリのカラーテーマを選択します。</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="flex gap-2">
                            <Button
                                variant={theme === 'light' ? 'default' : 'outline'}
                                onClick={() => setTheme('light')}
                                className="flex-1 rounded-xl"
                            >
                                <Sun className="mr-2 h-4 w-4" /> ライト
                            </Button>
                            <Button
                                variant={theme === 'dark' ? 'default' : 'outline'}
                                onClick={() => setTheme('dark')}
                                className="flex-1 rounded-xl"
                            >
                                <Moon className="mr-2 h-4 w-4" /> ダーク
                            </Button>
                            <Button
                                variant={theme === 'system' ? 'default' : 'outline'}
                                onClick={() => setTheme('system')}
                                className="flex-1 rounded-xl"
                            >
                                <Laptop className="mr-2 h-4 w-4" /> システム
                            </Button>
                        </div>
                    </CardContent>
                </Card>

                {/* 4. パスワード変更 */}
                <Card className="border-0 shadow-soft rounded-2xl">
                    <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                            <Lock className="h-5 w-5 text-primary" /> パスワード変更
                        </CardTitle>
                        <CardDescription>変更する場合のみ入力してください。</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid gap-2">
                            <Label>新しいパスワード</Label>
                            <Input
                                type="password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                className="rounded-xl"
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label>確認用パスワード</Label>
                            <Input
                                type="password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                className="rounded-xl"
                            />
                        </div>
                    </CardContent>
                </Card>

                {/* 保存ボタン (基本情報・パスワード用) */}
                <div className="flex justify-end">
                    <Button
                        size="lg"
                        onClick={handleUpdateProfile}
                        disabled={saving}
                        className="w-full md:w-auto rounded-xl bg-primary hover:bg-primary/90 font-bold shadow-lg"
                    >
                        {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        変更を保存する
                    </Button>
                </div>

                <Separator className="my-4" />

                {/* ログアウト */}
                <div className="text-center">
                    <Button
                        variant="outline"
                        onClick={async () => { await supabase.auth.signOut(); router.push('/login'); }}
                        className="text-red-500 hover:text-red-600 hover:bg-red-50 border-red-100 rounded-xl"
                    >
                        <LogOut className="mr-2 h-4 w-4" /> ログアウト
                    </Button>
                </div>
            </div>
        </div>
    );
}