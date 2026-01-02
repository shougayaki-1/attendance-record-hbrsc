"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { User, LogOut, ArrowLeft, Calendar, Copy, Check, Lock, RefreshCw, Bell, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ImageUpload } from "@/components/ui/image-upload";
import { updateEmail, updatePassword, updateProfile } from "@/actions/auth-actions";
import { regenerateCalendarToken } from "@/actions/user-actions";
import { FormError } from "@/components/ui/form-error";
import { LoadingScreen } from "@/components/ui/loading-screen";
import { PushNotificationManager } from "@/components/push-notification-manager";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function ProfilePage() {
    const router = useRouter();
    const supabase = createClient();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [isCopied, setIsCopied] = useState(false);
    const [isRegenerating, setIsRegenerating] = useState(false);

    const [email, setEmail] = useState("");
    const [name, setName] = useState("");
    const [avatarUrl, setAvatarUrl] = useState("");
    const [currentAvatarUrl, setCurrentAvatarUrl] = useState("");
    const [calendarToken, setCalendarToken] = useState("");
    const [provider, setProvider] = useState<string>("email"); // ログインプロバイダ

    const [newEmail, setNewEmail] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [isSecSaving, setIsSecSaving] = useState(false);

    const [profileErrors, setProfileErrors] = useState<Record<string, string[]>>({});
    const [securityErrors, setSecurityErrors] = useState<Record<string, string[]>>({});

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
            setProvider(user.app_metadata.provider || "email");

            const { data: profile } = await supabase
                .from("profiles")
                .select("*")
                .eq("id", user.id)
                .single();

            if (profile) {
                setName(profile.name || "");
                setAvatarUrl(profile.avatar_url || "");
                setCurrentAvatarUrl(profile.avatar_url || "");
                setCalendarToken(profile.calendar_token || "");
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const handleCopyCalendarUrl = () => {
        if (!calendarToken) return toast.error("トークンがありません。再発行してください。");
        const url = `${window.location.origin}/api/calendar/${calendarToken}`;
        navigator.clipboard.writeText(url);
        setIsCopied(true);
        toast.success("カレンダーURLをコピーしました");
        setTimeout(() => setIsCopied(false), 2000);
    };

    const handleRegenerateToken = async () => {
        if (!confirm("カレンダーURLを再発行しますか？\n古いURLは無効になります。")) return;
        setIsRegenerating(true);
        try {
            const res = await regenerateCalendarToken();
            if (res.token) {
                setCalendarToken(res.token);
                toast.success("URLを再発行しました");
            }
        } catch (e) {
            toast.error("再発行に失敗しました");
        } finally {
            setIsRegenerating(false);
        }
    };

    const handleUpdateProfile = async () => {
        setSaving(true);
        setProfileErrors({});
        const formData = new FormData();
        formData.append("name", name);
        formData.append("avatarUrl", avatarUrl);
        const res = await updateProfile(formData);
        if (res?.error || res?.fieldErrors) {
            if (res.fieldErrors) setProfileErrors(res.fieldErrors);
            if (res.error) toast.error(res.error);
        } else {
            toast.success("プロフィールを保存しました");
            setCurrentAvatarUrl(avatarUrl);
        }
        setSaving(false);
    };

    const handleUpdateSecurity = async () => {
        setIsSecSaving(true);
        setSecurityErrors({});
        let hasError = false;
        try {
            if (newEmail && newEmail !== email) {
                const formData = new FormData();
                formData.append("email", newEmail);
                const res = await updateEmail(formData);
                if (res?.error || res?.fieldErrors) {
                    if (res.fieldErrors) setSecurityErrors(prev => ({ ...prev, ...res.fieldErrors }));
                    if (res.error) toast.error("メール変更エラー: " + res.error);
                    hasError = true;
                } else {
                    toast.success("確認メールを送信しました。リンクをクリックして完了してください。");
                }
            }
            if (newPassword) {
                const formData = new FormData();
                formData.append("password", newPassword);
                const res = await updatePassword(formData);
                if (res?.error || res?.fieldErrors) {
                    if (res.fieldErrors) setSecurityErrors(prev => ({ ...prev, ...res.fieldErrors }));
                    if (res.error) toast.error("パスワード変更エラー: " + res.error);
                    hasError = true;
                } else {
                    toast.success("パスワードを変更しました");
                }
            }
            if (!hasError) {
                setNewEmail("");
                setNewPassword("");
            }
        } catch (e) {
            toast.error("エラーが発生しました");
        } finally {
            setIsSecSaving(false);
        }
    };

    if (loading) return <LoadingScreen />;

    const isEmailProvider = provider === "email";

    return (
        <div className="max-w-2xl mx-auto p-4 md:p-8 space-y-6 pb-24 text-left">
            <div className="flex items-center gap-4 mb-6">
                <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-full">
                    <ArrowLeft className="h-5 w-5" />
                </Button>
                <h1 className="text-2xl font-bold">アカウント設定</h1>
            </div>

            <Card className="border-0 shadow-soft rounded-2xl">
                <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2"><User className="h-5 w-5 text-primary" /> 基本情報</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="flex justify-center">
                        <ImageUpload currentUrl={currentAvatarUrl} onUploadComplete={setAvatarUrl} folder="members" />
                    </div>
                    <div className="grid gap-2">
                        <Label>表示名 (氏名)</Label>
                        <Input
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className={cn("rounded-xl h-11", profileErrors.name && "border-red-300")}
                        />
                        <FormError messages={profileErrors.name} />
                    </div>
                    <div className="grid gap-2">
                        <Label>現在のメールアドレス</Label>
                        <Input value={email} disabled className="rounded-xl h-11 bg-slate-50" />
                        {!isEmailProvider && (
                            <p className="text-xs text-slate-400">
                                {provider} アカウントでログイン中
                            </p>
                        )}
                    </div>
                </CardContent>
                <CardFooter className="bg-slate-50/50 justify-end rounded-b-2xl p-4">
                    <Button onClick={handleUpdateProfile} disabled={saving} className="rounded-xl font-bold px-8">
                        {saving ? "保存中..." : "保存"}
                    </Button>
                </CardFooter>
            </Card>

            <Card className="border-0 shadow-soft rounded-2xl">
                <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2"><Bell className="h-5 w-5 text-primary" /> 通知設定</CardTitle>
                    <CardDescription>この端末でのプッシュ通知設定です。</CardDescription>
                </CardHeader>
                <CardContent>
                    <PushNotificationManager className="bg-white border-0 p-0 shadow-none" />
                </CardContent>
            </Card>

            <Card className="border-0 shadow-soft rounded-2xl">
                <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2"><Lock className="h-5 w-5 text-primary" /> セキュリティ</CardTitle>
                    <CardDescription>メールアドレスやパスワードを変更できます。</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {isEmailProvider ? (
                        <>
                            <div className="grid gap-2">
                                <Label>新しいメールアドレス</Label>
                                <Input type="email" placeholder="変更する場合のみ入力" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} className={cn("rounded-xl h-11", securityErrors.email && "border-red-300")} />
                                <FormError messages={securityErrors.email} />
                                <p className="text-[10px] text-slate-400">
                                    ※変更後のアドレスに確認メールが送信されます。リンクをクリックすると変更が完了します。
                                </p>
                            </div>
                            <div className="grid gap-2">
                                <Label>新しいパスワード</Label>
                                <Input type="password" placeholder="変更する場合のみ入力 (6文字以上)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={cn("rounded-xl h-11", securityErrors.password && "border-red-300")} />
                                <FormError messages={securityErrors.password} />
                            </div>
                        </>
                    ) : (
                        <Alert className="bg-slate-50 border-slate-200">
                            <AlertCircle className="h-4 w-4 text-slate-400" />
                            <AlertDescription className="text-xs text-slate-500">
                                Googleアカウント等でログインしているため、パスワードの変更はできません。
                            </AlertDescription>
                        </Alert>
                    )}
                </CardContent>
                {isEmailProvider && (
                    <CardFooter className="bg-slate-50/50 justify-end rounded-b-2xl p-4">
                        <Button onClick={handleUpdateSecurity} disabled={isSecSaving || (!newEmail && !newPassword)} className="rounded-xl font-bold px-8">
                            {isSecSaving ? "保存中..." : "変更を保存"}
                        </Button>
                    </CardFooter>
                )}
            </Card>

            <Card className="border-0 shadow-soft rounded-2xl bg-blue-50/30 border-2 border-blue-100">
                <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2 text-blue-700"><Calendar className="h-5 w-5" /> カレンダー同期</CardTitle>
                    <CardDescription>スマホの標準カレンダーやGoogleカレンダーに予定を表示させることができます。</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <Label className="text-xs font-bold text-slate-500">自分専用の購読用URL</Label>
                        <div className="flex gap-2">
                            <Input readOnly value={calendarToken ? `${typeof window !== "undefined" ? window.location.origin : ""}/api/calendar/${calendarToken}` : "生成中..."} className="bg-white rounded-xl h-11 font-mono text-[10px]" />
                            <Button size="icon" variant="outline" onClick={handleRegenerateToken} disabled={isRegenerating} className="rounded-xl shrink-0 h-11 w-11 border-slate-200" title="URLを再発行"><RefreshCw className={cn("h-4 w-4", isRegenerating && "animate-spin")} /></Button>
                            <Button size="icon" onClick={handleCopyCalendarUrl} disabled={!calendarToken} className="rounded-xl shrink-0 h-11 w-11">{isCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}</Button>
                        </div>
                    </div>
                    <div className="bg-white p-3 rounded-xl border border-blue-100 text-[10px] text-blue-600 leading-relaxed">
                        <p className="font-bold mb-1">【設定方法】</p>
                        <p>iPhone: 設定アプリ ＞ カレンダー ＞ アカウント ＞ アカウントを追加 ＞ その他 ＞ 照会するカレンダーを追加 ＞ URLをペースト</p>
                        <p className="mt-1">Google: パソコン版Googleカレンダー ＞ 他のカレンダーの「＋」 ＞ URLで追加 ＞ URLをペースト</p>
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