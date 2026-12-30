"use client";

import { useState, useEffect, Suspense } from "react";
import { login, signup, loginWithGoogle, forgotPassword } from "@/actions/auth-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Loader2, Eye, EyeOff } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { FormError } from "@/components/ui/form-error";
import { cn } from "@/lib/utils";
import { Turnstile } from '@marsidev/react-turnstile'; // ★追加

// 検索パラメータを処理するコンポーネント
function LoginParamsHandler() {
    const searchParams = useSearchParams();
    const router = useRouter();

    useEffect(() => {
        const error = searchParams.get("error");
        const message = searchParams.get("message");

        if (error || message) {
            // 遅延させてToastを表示
            setTimeout(() => {
                if (error === "access_denied" && message?.includes("expired")) {
                    toast.error("リンクの有効期限が切れているか、既に使用されています。", {
                        description: "もう一度パスワードリセットを行ってください。"
                    });
                } else {
                    toast.error(message || "認証エラーが発生しました");
                }
                router.replace("/login");
            }, 0);
        }
    }, [searchParams, router]);

    return null;
}

// Googleログインフォーム
function GoogleLoginForm() {
    const searchParams = useSearchParams();
    const next = searchParams.get("next") || "/";

    return (
        <form action={loginWithGoogle}>
            <input type="hidden" name="next" value={next} />
            <Button
                variant="outline"
                className="w-full h-12 rounded-xl border-slate-200 font-bold text-slate-600 gap-3 hover:bg-slate-50 bg-white"
                type="submit"
            >
                <svg className="h-5 w-5" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
                Googleでログイン
            </Button>
        </form>
    );
}

export default function LoginPage() {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [isResetOpen, setIsResetOpen] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    
    // ★追加: Turnstileトークンの状態管理
    const [turnstileToken, setTurnstileToken] = useState("");

    const handleAuth = async (formData: FormData, type: 'login' | 'signup') => {
        setIsLoading(true);
        setErrors({});

        // ★追加: トークンを送信データに追加
        formData.set("cf-turnstile-response", turnstileToken);

        const action = type === 'login' ? login : signup;
        const res = await action(formData);

        if (res?.error || res?.fieldErrors) {
            if (res.fieldErrors) setErrors(res.fieldErrors);
            if (res.error) toast.error(res.error);
            setIsLoading(false);
            // エラー時はトークンが無効になることがあるため、必要ならリセット処理を入れる（Turnstileコンポーネントが自動処理する場合もあり）
        } else if (res?.success) {
            toast.success(type === 'login' ? "ログインしました" : "登録しました。メールを確認してください。");
            if (type === 'login') {
                // Preserve the explicit ordinary start intent after successful email login.
                // Use one fixed destination; arbitrary query destinations are not followed.
                const intent = new URLSearchParams(window.location.search).get("next");
                router.push(intent === "/onboarding?mode=create" ? "/teams/create?from=onboarding" : "/");
                router.refresh();
            }
        }
        if (type === 'signup') setIsLoading(false);
    };

    const handleReset = async (formData: FormData) => {
        setIsLoading(true);
        // パスワードリセットにもBot対策を入れるなら、ここでもトークンを付与する
        formData.set("cf-turnstile-response", turnstileToken);
        
        const res = await forgotPassword(formData);
        setIsLoading(false);

        if (res?.fieldErrors?.email) {
            toast.error(res.fieldErrors.email[0]);
        } else if (res?.error) {
            toast.error(res.error);
        } else {
            toast.success("リセットメールを送信しました");
            setIsResetOpen(false);
        }
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA] px-4 py-8">
            <Suspense fallback={null}>
                <LoginParamsHandler />
            </Suspense>

            <Card className="w-full max-w-md border-0 shadow-soft rounded-2xl">
                <CardHeader className="space-y-1 text-center">
                    <CardTitle className="text-2xl font-poppins font-extrabold text-primary">Attendance</CardTitle>
                    <CardDescription>
                        ログインまたは新規登録してください
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">

                    <Suspense fallback={<Button variant="outline" className="w-full h-12 rounded-xl border-slate-200" disabled><Loader2 className="h-5 w-5 animate-spin" /></Button>}>
                        <GoogleLoginForm />
                    </Suspense>

                    <div className="relative">
                        <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-slate-100" /></div>
                        <div className="relative flex justify-center text-xs uppercase"><span className="bg-white px-2 text-slate-400 font-medium">Or</span></div>
                    </div>

                    <div className="space-y-4">
                        <form className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="email">Email</Label>
                                <Input
                                    id="email"
                                    name="email"
                                    type="email"
                                    placeholder="m@example.com"
                                    required
                                    className={cn("rounded-xl h-11", errors.email && "border-red-300")}
                                />
                                <FormError messages={errors.email} />
                            </div>
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <Label htmlFor="password">Password</Label>
                                    <Dialog open={isResetOpen} onOpenChange={setIsResetOpen}>
                                        <DialogTrigger asChild>
                                            <Button variant="link" size="sm" className="px-0 font-normal text-xs text-primary h-auto">忘れた場合</Button>
                                        </DialogTrigger>
                                        <DialogContent>
                                            <DialogHeader>
                                                <DialogTitle>パスワードの再設定</DialogTitle>
                                                <DialogDescription>登録済みのメールアドレスを入力してください。<br />リセット用のリンクを送信します。</DialogDescription>
                                            </DialogHeader>
                                            <form action={handleReset} className="space-y-4 mt-2">
                                                <div className="space-y-2">
                                                    <Label>メールアドレス</Label>
                                                    <Input name="email" type="email" required className="rounded-xl" placeholder="m@example.com" />
                                                </div>
                                                {/* ダイアログ内にもBot対策を入れるならここにTurnstileを配置 */}
                                                <DialogFooter>
                                                    <Button type="submit" disabled={isLoading} className="rounded-xl bg-primary font-bold w-full">
                                                        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} 送信
                                                    </Button>
                                                </DialogFooter>
                                            </form>
                                        </DialogContent>
                                    </Dialog>
                                </div>

                                <div className="relative">
                                    <Input
                                        id="password"
                                        name="password"
                                        type={showPassword ? "text" : "password"}
                                        required
                                        className={cn("rounded-xl h-11 pr-10", errors.password && "border-red-300")}
                                    />
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                                        onClick={() => setShowPassword(!showPassword)}
                                    >
                                        {showPassword ? <EyeOff className="h-4 w-4 text-slate-400" /> : <Eye className="h-4 w-4 text-slate-400" />}
                                    </Button>
                                </div>
                                <FormError messages={errors.password} />
                            </div>

                            {/* ★追加: Cloudflare Turnstile ウィジェット */}
                            <div className="flex justify-center py-1">
                                <Turnstile
                                    siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
                                    onSuccess={(token) => setTurnstileToken(token)}
                                    options={{ theme: 'light', size: 'flexible' }}
                                />
                            </div>

                            <div className="pt-2 flex flex-col gap-2">
                                <Button
                                    formAction={(fd) => handleAuth(fd, 'login')}
                                    className="w-full h-12 rounded-xl bg-primary hover:bg-primary/90 font-bold shadow-md"
                                    disabled={isLoading}
                                >
                                    {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} ログイン
                                </Button>
                                <Button
                                    formAction={(fd) => handleAuth(fd, 'signup')}
                                    variant="ghost"
                                    className="w-full h-12 rounded-xl text-slate-500 font-bold"
                                    disabled={isLoading}
                                >
                                    新規登録はこちら
                                </Button>
                            </div>
                        </form>
                    </div>

                    <div className="mt-6 text-center text-[10px] text-slate-400 flex gap-4 justify-center border-t pt-4">
                        <Link href="/terms" className="hover:text-primary hover:underline">利用規約</Link>
                        <span>|</span>
                        <Link href="/privacy" className="hover:text-primary hover:underline">プライバシーポリシー</Link>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}