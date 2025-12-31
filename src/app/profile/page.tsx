"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Loader2, User, LogOut, ArrowLeft, Sun, Calendar, Copy, Check, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import { ImageUpload } from "@/components/ui/image-upload";
import { updateEmail, updatePassword } from "@/actions/auth-actions"; // ★インポート

export default function ProfilePage() {
    const router = useRouter();
    const supabase = createClient();
    const { setTheme, theme } = useTheme();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [isCopied, setIsCopied] = useState(false);

    const [email, setEmail] = useState("");
    const [name, setName] = useState("");
    const [avatarUrl, setAvatarUrl] = useState("");
    const [calendarToken, setCalendarToken] = useState("");

    // セキュリティ設定用
    const [newEmail, setNewEmail] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [isSecSaving, setIsSecSaving] = useState(false);

    useEffect(() => {
        fetchProfile();
    }, []);

    const fetchProfile = async () => {
        setLoading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                router.push("/login");
                return;
            }
            setEmail(user.email || "");

            const { data: profile } = await supabase
                .from("profiles")
                .select("name, calendar_token, avatar_url")
                .eq("id", user.id)
                .single();

            if (profile) {
                setName(profile.name || "");
                setAvatarUrl(profile.avatar_url || "");

                if (profile.calendar_token) {
                    setCalendarToken(profile.calendar_token);
                } else {
                    const newToken = crypto.randomUUID();
                    await supabase.from("profiles").update({ calendar_token: newToken }).eq("id", user.id);
                    setCalendarToken(newToken);
                }
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const handleCopyCalendarUrl = () => {
        if (!calendarToken) return toast.error("トークンを生成中です。少々お待ちください。");
        const url = `${window.location.origin}/api/calendar/${calendarToken}`;
        navigator.clipboard.writeText(url);
        setIsCopied(true);
        toast.success("カレンダーURLをコピーしました");
        setTimeout(() => setIsCopied(false), 2000);
    };

    const handleUpdateProfile = async () => {
        if (!name.trim()) return toast.error("名前を入力してください");
        setSaving(true);
        const { error } = await supabase.from("profiles").update({
            name,
            avatar_url: avatarUrl || null
        }).eq("id", (await supabase.auth.getUser()).data.user?.id);

        setSaving(false);
        if (error) toast.error("更新に失敗しました");
        else {
            toast.success("プロフィールを保存しました");
            router.refresh();
        }
    };

    const handleUpdateSecurity = async () => {
        setIsSecSaving(true);
        try {
            // メールアドレス変更
            if (newEmail && newEmail !== email) {
                const formData = new FormData();
                formData.append("email", newEmail);
                const res = await updateEmail(formData);
                if (res?.error) toast.error("メール変更エラー: " + res.error);
                else toast.success("確認メールを送信しました。リンクをクリックして変更を完了してください。");
            }

            // パスワード変更
            if (newPassword) {
                if (newPassword.length < 6) {
                    toast.error("パスワードは6文字以上で入力してください");
                } else {
                    const formData = new FormData();
                    formData.append("password", newPassword);
                    const res = await updatePassword(formData);
                    if (res?.error) toast.error("パスワード変更エラー: " + res.error);
                    else toast.success("パスワードを変更しました");
                }
            }

            // 入力クリア
            setNewEmail("");
            setNewPassword("");

        } catch (e) {
            toast.error("エラーが発生しました");
        } finally {
            setIsSecSaving(false);
        }
    };

    if (loading) return <div className="flex justify-center items-center h-screen"><Loader2 className="animate-spin h-8 w-8 text-primary" /></div>;

    return (
        <div className="max-w-2xl mx-auto p-4 md:p-8 space-y-6 pb-24 text-left">
            <div className="flex items-center gap-4 mb-6">
                <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-full">
                    <ArrowLeft className="h-5 w-5" />
                </Button>
                <h1 className="text-2xl font-bold">アカウント設定</h1>
            </div>

            {/* 1. プロフィール基本設定 */}
            <Card className="border-0 shadow-soft rounded-2xl">
                <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2"><User className="h-5 w-5 text-primary" /> 基本情報</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="flex justify-center">
                        <ImageUpload currentUrl={avatarUrl} onUploadComplete={setAvatarUrl} folder="members" />
                    </div>
                    <div className="grid gap-2">
                        <Label>表示名 (氏名)</Label>
                        <Input value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl h-11" />
                    </div>
                    <div className="grid gap-2">
                        <Label>現在のメールアドレス</Label>
                        <Input value={email} disabled className="rounded-xl h-11 bg-slate-50" />
                    </div>
                </CardContent>
                <CardFooter className="bg-slate-50/50 justify-end rounded-b-2xl p-4">
                    <Button onClick={handleUpdateProfile} disabled={saving} className="rounded-xl font-bold px-8">保存</Button>
                </CardFooter>
            </Card>

            {/* 2. セキュリティ設定 (追加) */}
            <Card className="border-0 shadow-soft rounded-2xl">
                <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2"><Lock className="h-5 w-5 text-primary" /> セキュリティ</CardTitle>
                    <CardDescription>メールアドレスやパスワードを変更できます。</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid gap-2">
                        <Label>新しいメールアドレス</Label>
                        <Input
                            type="email"
                            placeholder="変更する場合のみ入力"
                            value={newEmail}
                            onChange={(e) => setNewEmail(e.target.value)}
                            className="rounded-xl h-11"
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label>新しいパスワード</Label>
                        <Input
                            type="password"
                            placeholder="変更する場合のみ入力 (6文字以上)"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            className="rounded-xl h-11"
                        />
                    </div>
                </CardContent>
                <CardFooter className="bg-slate-50/50 justify-end rounded-b-2xl p-4">
                    <Button onClick={handleUpdateSecurity} disabled={isSecSaving || (!newEmail && !newPassword)} className="rounded-xl font-bold px-8">変更を保存</Button>
                </CardFooter>
            </Card>

            {/* 3. カレンダー同期 */}
            <Card className="border-0 shadow-soft rounded-2xl bg-blue-50/30 border-2 border-blue-100">
                <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2 text-blue-700">
                        <Calendar className="h-5 w-5" /> カレンダー同期
                    </CardTitle>
                    <CardDescription>
                        スマホの標準カレンダーやGoogleカレンダーに予定を表示させることができます。
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <Label className="text-xs font-bold text-slate-500">自分専用の購読用URL</Label>
                        <div className="flex gap-2">
                            <Input
                                readOnly
                                value={calendarToken ? `${window.location.origin}/api/calendar/${calendarToken}` : "生成中..."}
                                className="bg-white rounded-xl h-11 font-mono text-[10px]"
                            />
                            <Button size="icon" onClick={handleCopyCalendarUrl} disabled={!calendarToken} className="rounded-xl shrink-0 h-11 w-11">
                                {isCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                            </Button>
                        </div>
                    </div>
                    <div className="bg-white p-3 rounded-xl border border-blue-100 text-[10px] text-blue-600 leading-relaxed">
                        <p className="font-bold mb-1">【設定方法】</p>
                        <p>iPhone: 設定アプリ ＞ カレンダー ＞ アカウント ＞ アカウントを追加 ＞ その他 ＞ 照会するカレンダーを追加 ＞ URLをペースト</p>
                        <p className="mt-1">Google: パソコン版Googleカレンダー ＞ 他のカレンダーの「＋」 ＞ URLで追加 ＞ URLをペースト</p>
                    </div>
                </CardContent>
            </Card>

            {/* 4. 外観設定 */}
            <Card className="border-0 shadow-soft rounded-2xl">
                <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2"><Sun className="h-5 w-5 text-primary" /> 外観設定</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="flex bg-slate-100 p-1 rounded-xl gap-1">
                        <Button variant={theme === 'light' ? 'secondary' : 'ghost'} onClick={() => setTheme('light')} className={cn("flex-1 rounded-lg h-10 shadow-none", theme === 'light' && "bg-white text-primary shadow-sm")}>ライト</Button>
                        <Button variant={theme === 'dark' ? 'secondary' : 'ghost'} onClick={() => setTheme('dark')} className={cn("flex-1 rounded-lg h-10 shadow-none", theme === 'dark' && "bg-white text-primary shadow-sm")}>ダーク</Button>
                        <Button variant={theme === 'system' ? 'secondary' : 'ghost'} onClick={() => setTheme('system')} className={cn("flex-1 rounded-lg h-10 shadow-none", theme === 'system' && "bg-white text-primary shadow-sm")}>自動</Button>
                    </div>
                </CardContent>
            </Card>

            <Separator />
            <div className="flex justify-center">
                <Button variant="ghost" onClick={async () => { await supabase.auth.signOut(); router.push('/login'); }} className="text-red-500 hover:text-red-600 hover:bg-red-50 rounded-xl font-bold">
                    <LogOut className="mr-2 h-4 w-4" /> ログアウト
                </Button>
            </div>
        </div>
    );
}