"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/components/confirm-dialog";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { User, Calendar, Copy, Check, Lock, RefreshCw, Bell, AlertCircle, ShieldCheck, HelpCircle, AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ImageUpload } from "@/components/ui/image-upload";
import { updateEmail, updatePassword, updateProfile } from "@/actions/auth-actions";
import { regenerateCalendarToken, deleteAccount } from "@/actions/user-actions";
import { FormError } from "@/components/ui/form-error";
import { PushNotificationManager } from "@/components/push-notification-manager";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
    Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter 
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Props = {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    user: any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    profile: any;
    linkedProviders: string[];
};

export function AccountTab({ user, profile, linkedProviders }: Props) {
    const router = useRouter();
    const confirm = useConfirm();
    const supabase = createClient();

    // 基本情報
    const [name, setName] = useState(profile?.name || "");
    const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url || "");
    const [currentAvatarUrl, setCurrentAvatarUrl] = useState(profile?.avatar_url || "");
    const [saving, setSaving] = useState(false);
    const [profileErrors, setProfileErrors] = useState<Record<string, string[]>>({});

    // セキュリティ
    const [newEmail, setNewEmail] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [isSecSaving, setIsSecSaving] = useState(false);
    const [securityErrors, setSecurityErrors] = useState<Record<string, string[]>>({});

    // カレンダー
    const [calendarToken, setCalendarToken] = useState(profile?.calendar_token || "");
    const [isRegenerating, setIsRegenerating] = useState(false);
    const [isCopied, setIsCopied] = useState(false);

    // アカウント削除
    const [isDeleting, setIsDeleting] = useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

    // ログイン方法判定
    const isOAuthLogin = linkedProviders.some(p => p !== 'email');
    const hasPasswordCapability = linkedProviders.includes("email");
    const canChangeSecurity = hasPasswordCapability && !isOAuthLogin;

    // --- Actions ---

    const handleUpdateProfile = async () => {
        setSaving(true);
        setProfileErrors({});
        const formData = new FormData();
        formData.append("name", name);
        formData.append("avatarUrl", avatarUrl);
        
        try {
            const res = await updateProfile(formData);
            if (res?.error || res?.fieldErrors) {
                if (res.fieldErrors) setProfileErrors(res.fieldErrors);
                if (res.error) toast.error(res.error);
            } else {
                toast.success("プロフィールを保存しました");
                setCurrentAvatarUrl(avatarUrl);
                router.refresh();
            }
        } catch {
            toast.error("更新に失敗しました");
        } finally {
            setSaving(false);
        }
    };

    const handleUpdateSecurity = async () => {
        setIsSecSaving(true);
        setSecurityErrors({});
        let hasError = false;
        try {
            if (newEmail && newEmail !== user.email) {
                const formData = new FormData();
                formData.append("email", newEmail);
                const res = await updateEmail(formData);
                if (res?.error || res?.fieldErrors) {
                    if (res.fieldErrors) setSecurityErrors(prev => ({ ...prev, ...res.fieldErrors }));
                    if (res.error) toast.error("メール変更エラー: " + res.error);
                    hasError = true;
                } else {
                    toast.success("確認メールを送信しました");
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
        } catch (_e) { // eslint-disable-line @typescript-eslint/no-unused-vars
            toast.error("エラーが発生しました");
        } finally {
            setIsSecSaving(false);
        }
    };

    const handleCopyCalendarUrl = () => {
        if (!calendarToken) return toast.error("トークンがありません");
        const url = `${window.location.origin}/api/calendar/${calendarToken}`;
        navigator.clipboard.writeText(url);
        setIsCopied(true);
        toast.success("カレンダーURLをコピーしました");
        setTimeout(() => setIsCopied(false), 2000);
    };

    const handleRegenerateToken = async () => {
        if (!(await confirm({
            title: "カレンダーURLの再発行",
            description: "カレンダーURLを再発行しますか？\n古いURLは無効になります。",
            confirmText: "再発行する",
            variant: "destructive",
        }))) return;
        setIsRegenerating(true);
        try {
            const res = await regenerateCalendarToken();
            if (res.token) {
                setCalendarToken(res.token);
                toast.success("URLを再発行しました");
            }
        } catch (_e) { // eslint-disable-line @typescript-eslint/no-unused-vars
            toast.error("再発行に失敗しました");
        } finally {
            setIsRegenerating(false);
        }
    };

    const handleDeleteAccount = async () => {
        setIsDeleting(true);
        try {
            await deleteAccount();
            toast.success("アカウントを削除しました");
        } catch (error: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
            toast.error(error.message || "削除に失敗しました");
            setIsDeleting(false);
            setIsDeleteDialogOpen(false);
        }
    };

    return (
        <div className="space-y-3">
            {/* ログイン情報はプロフィール以外の用途で確認する */}
            {/* プロフィール設定 */}
            <details className="rounded-lg border bg-white" open><summary className="min-h-11 cursor-pointer px-4 py-3 text-base font-medium">プロフィール</summary>
<Card className="border-0 shadow-none">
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
                        <Input value={user.email || ""} disabled className="rounded-xl h-11 bg-slate-50" />
                    </div>
                </CardContent>
                <CardFooter className="bg-slate-50/50 justify-end rounded-b-2xl p-4">
                    <Button onClick={handleUpdateProfile} disabled={saving} className="rounded-xl font-bold px-8">
                        {saving ? "保存中..." : "保存"}
                    </Button>
                </CardFooter>
            </Card></details>

            {/* 通知設定 */}
            <details className="rounded-lg border bg-white"><summary className="min-h-11 cursor-pointer px-4 py-3 text-base font-medium">この端末の通知</summary>
<Card className="border-0 shadow-none">
                <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2"><Bell className="h-5 w-5 text-primary" /> 通知設定</CardTitle>
                    <CardDescription>この端末でのプッシュ通知設定です。</CardDescription>
                </CardHeader>
                <CardContent>
                    <PushNotificationManager className="bg-white border-0 p-0 shadow-none" />
                </CardContent>
            </Card></details>

            {/* セキュリティ */}
            <details className="rounded-lg border bg-white"><summary className="min-h-11 cursor-pointer px-4 py-3 text-base font-medium">ログイン方法</summary>
<Card className="border-0 shadow-none">
                <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2"><Lock className="h-5 w-5 text-primary" /> セキュリティ</CardTitle>
                    <CardDescription>メールアドレスやパスワードを変更できます。</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">            <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-100">
                <ShieldCheck className="h-4 w-4 text-green-600" />
                <span>
                    連携アカウント: <span className="font-bold">{linkedProviders.join(", ")}</span>
                </span>
            </div>


                    {canChangeSecurity ? (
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
                            <AlertTitle className="text-sm font-bold text-slate-700">設定変更不可</AlertTitle>
                            <AlertDescription className="text-xs text-slate-500 mt-1">
                                外部サービスでログイン中、またはパスワード未設定のため変更できません。<br />
                                変更するには一度ログアウトし、メール認証を行ってください。
                            </AlertDescription>
                        </Alert>
                    )}
                </CardContent>
                {canChangeSecurity && (
                    <CardFooter className="bg-slate-50/50 justify-end rounded-b-2xl p-4">
                        <Button onClick={handleUpdateSecurity} disabled={isSecSaving || (!newEmail && !newPassword)} className="rounded-xl font-bold px-8">
                            {isSecSaving ? "保存中..." : "変更を保存"}
                        </Button>
                    </CardFooter>
                )}
            </Card></details>

            {/* カレンダー連携 */}
            {/* 修正: border-0 を削除 */}
            <details className="rounded-lg border bg-white"><summary className="min-h-11 cursor-pointer px-4 py-3 text-base font-medium">カレンダー連携</summary>
<Card className="border-0 shadow-none">
                <CardHeader>
                    <div className="flex justify-between items-start">
                        <div>
                            <CardTitle className="text-lg flex items-center gap-2 text-blue-700"><Calendar className="h-5 w-5" /> カレンダー同期</CardTitle>
                            <CardDescription>スマホやGoogleカレンダーに予定を表示できます。</CardDescription>
                        </div>
                        <Dialog>
                            <DialogTrigger asChild>
                                <Button size="sm" variant="ghost" className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 -mt-1 h-8 rounded-lg gap-1">
                                    <HelpCircle className="h-4 w-4" /> 設定方法
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="sm:max-w-md">
                                <DialogHeader>
                                    <DialogTitle>カレンダー同期の設定方法</DialogTitle>
                                    <DialogDescription>
                                        コピーしたURLを使って、外部カレンダーに購読設定を追加します。
                                    </DialogDescription>
                                </DialogHeader>
                                <Tabs defaultValue="ios" className="w-full">
                                    <TabsList className="grid w-full grid-cols-2">
                                        <TabsTrigger value="ios">iPhone (iOS)</TabsTrigger>
                                        <TabsTrigger value="google">Googleカレンダー</TabsTrigger>
                                    </TabsList>
                                    <TabsContent value="ios" className="space-y-3 pt-2 text-sm leading-relaxed">
                                        <ol className="list-decimal pl-5 space-y-2 text-slate-700">
                                            <li><span className="font-bold">「設定」アプリ</span>を開く</li>
                                            <li><span className="font-bold">「カレンダー」</span> ＞ <span className="font-bold">「アカウント」</span>を選択</li>
                                            <li><span className="font-bold">「アカウントを追加」</span> ＞ <span className="font-bold">「その他」</span>を選択</li>
                                            <li><span className="font-bold">「照会するカレンダーを追加」</span>を選択</li>
                                            <li>コピーしたURLを貼り付けて「次へ」</li>
                                            <li>内容を確認して「保存」</li>
                                        </ol>
                                    </TabsContent>
                                    <TabsContent value="google" className="space-y-3 pt-2 text-sm leading-relaxed">
                                        <ol className="list-decimal pl-5 space-y-2 text-slate-700">
                                            <li>Webブラウザで<span className="font-bold">Googleカレンダー</span>を開く</li>
                                            <li>左側メニュー「他のカレンダー」の横にある<span className="font-bold">「＋」</span>をクリック</li>
                                            <li><span className="font-bold">「URLで追加」</span>を選択</li>
                                            <li>コピーしたURLを貼り付けて「カレンダーを追加」</li>
                                        </ol>
                                    </TabsContent>
                                </Tabs>
                            </DialogContent>
                        </Dialog>
                    </div>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <Label className="text-xs font-bold text-slate-500">自分専用の購読用URL</Label>
                        <div className="flex flex-wrap gap-2 w-full">
                            <Input readOnly value={calendarToken ? `${typeof window !== "undefined" ? window.location.origin : ""}/api/calendar/${calendarToken}` : "生成中..."} className="bg-white rounded-xl h-11 font-mono text-[10px] flex-1 min-w-[150px]" />
                            <div className="flex gap-2">
                                <Button size="icon" variant="outline" onClick={handleRegenerateToken} disabled={isRegenerating} className="rounded-xl shrink-0 h-11 w-11 border-slate-200" title="URLを再発行"><RefreshCw className={cn("h-4 w-4", isRegenerating && "animate-spin")} /></Button>
                                <Button size="icon" onClick={handleCopyCalendarUrl} disabled={!calendarToken} className="rounded-xl shrink-0 h-11 w-11">{isCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}</Button>
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card></details>

            {/* ログアウト */}
            <div className="flex justify-center pt-4">
                <Button variant="outline" onClick={async () => { await supabase.auth.signOut(); router.push('/login'); }} className="rounded-xl font-bold border-slate-200 text-slate-600 w-full sm:w-auto px-8">
                    {/* LogOut アイコンはインポート済みだが使用されていなかったので、ここで使用 */}
                    <span className="mr-2"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-log-out"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg></span> ログアウト
                </Button>
            </div>

            {/* Danger Zone: アカウント削除 */}
            <details className="rounded-lg border bg-white"><summary className="min-h-11 cursor-pointer px-4 py-3 text-base font-medium">アカウント削除</summary>
<Card className="border-0 shadow-none">
                <CardHeader>
                    <div className="flex items-center gap-2 text-red-600">
                        <AlertTriangle className="h-5 w-5" />
                        <CardTitle className="text-lg">アカウント削除</CardTitle>
                    </div>
                    <CardDescription>
                        アカウント削除に関する設定です。この操作は取り消せません。
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <p className="text-sm text-slate-600">
                        アカウントを削除すると、あなたが作成したチーム、家族グループ、および登録した全てのデータ（出欠記録など）が永久に削除されます。
                    </p>
                </CardContent>
                <CardFooter className="flex justify-end border-t border-red-100 p-4">
                    <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
                        <DialogTrigger asChild>
                            <Button variant="destructive" className="rounded-xl font-bold bg-red-600 hover:bg-red-700">アカウントを削除する</Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>本当に削除しますか？</DialogTitle>
                                <DialogDescription>
                                    この操作は元に戻せません。<br />
                                    あなたがオーナーのチームに参加している他のメンバーのデータも削除される可能性があります。
                                </DialogDescription>
                            </DialogHeader>
                            <DialogFooter>
                                <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)} disabled={isDeleting} className="rounded-xl">
                                    キャンセル
                                </Button>
                                <Button variant="destructive" onClick={handleDeleteAccount} disabled={isDeleting} className="rounded-xl bg-red-600 hover:bg-red-700">
                                    {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    削除実行
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                </CardFooter>
            </Card></details>
        </div>
    );
}