"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { updateEmail, updatePassword } from "@/actions/auth-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Loader2, User, Lock, LogOut, ArrowLeft, Sun, Moon, Laptop, Mail } from "lucide-react";
import { toast } from "sonner";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";

export default function ProfilePage() {
    const router = useRouter();
    const supabase = createClient();
    const { setTheme, theme } = useTheme();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [email, setEmail] = useState("");
    const [name, setName] = useState("");

    const [newEmail, setNewEmail] = useState("");
    const [newPassword, setNewPassword] = useState("");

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
                .select("name")
                .eq("id", user.id)
                .single();

            if (profile) {
                setName(profile.name || "");
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateName = async () => {
        if (!name.trim()) return toast.error("名前を入力してください");
        setSaving(true);
        const { error } = await supabase.from("profiles").update({ name }).eq("id", (await supabase.auth.getUser()).data.user?.id);
        setSaving(false);
        if (error) toast.error("更新に失敗しました");
        else toast.success("氏名を保存しました");
    };

    const handleUpdateEmail = async () => {
        if (!newEmail) return;
        setSaving(true);
        const formData = new FormData();
        formData.append("email", newEmail);
        const res = await updateEmail(formData);
        setSaving(false);
        if (res && 'error' in res) toast.error(res.error);
        else toast.success("確認メールを送信しました");
    };

    const handleUpdatePassword = async () => {
        if (newPassword.length < 6) return toast.error("6文字以上で入力してください");
        setSaving(true);
        const formData = new FormData();
        formData.append("password", newPassword);
        const res = await updatePassword(formData);
        setSaving(false);
        if (res && 'error' in res) toast.error(res.error);
        else {
            toast.success("パスワードを更新しました");
            setNewPassword("");
        }
    };

    if (loading) return <div className="flex justify-center items-center h-screen"><Loader2 className="animate-spin h-8 w-8 text-primary" /></div>;

    return (
        <div className="max-w-2xl mx-auto p-4 md:p-8 space-y-6 pb-24">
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
                <CardContent className="space-y-4">
                    <div className="grid gap-2">
                        <Label>表示名 (氏名)</Label>
                        <Input value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl h-11" />
                    </div>
                </CardContent>
                <CardFooter className="bg-slate-50/50 justify-end rounded-b-2xl p-4">
                    <Button onClick={handleUpdateName} disabled={saving} className="rounded-xl font-bold">
                        氏名を保存
                    </Button>
                </CardFooter>
            </Card>

            <Card className="border-0 shadow-soft rounded-2xl">
                <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2"><Sun className="h-5 w-5 text-primary" /> 外観設定</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="flex bg-slate-100 p-1 rounded-xl gap-1">
                        <Button
                            variant={theme === 'light' ? 'secondary' : 'ghost'}
                            onClick={() => setTheme('light')}
                            className={cn("flex-1 rounded-lg h-10 shadow-none", theme === 'light' && "bg-white text-primary shadow-sm")}
                        >
                            <Sun className="h-4 w-4 mr-2" />ライト
                        </Button>
                        <Button
                            variant={theme === 'dark' ? 'secondary' : 'ghost'}
                            onClick={() => setTheme('dark')}
                            className={cn("flex-1 rounded-lg h-10 shadow-none", theme === 'dark' && "bg-white text-primary shadow-sm")}
                        >
                            <Moon className="h-4 w-4 mr-2" />ダーク
                        </Button>
                        <Button
                            variant={theme === 'system' ? 'secondary' : 'ghost'}
                            onClick={() => setTheme('system')}
                            className={cn("flex-1 rounded-lg h-10 shadow-none", theme === 'system' && "bg-white text-primary shadow-sm")}
                        >
                            <Laptop className="h-4 w-4 mr-2" />自動
                        </Button>
                    </div>
                </CardContent>
            </Card>

            <Card className="border-0 shadow-soft rounded-2xl">
                <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2"><Mail className="h-5 w-5 text-primary" /> メールアドレス</CardTitle>
                    <CardDescription>現在のメールアドレス: {email}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid gap-2">
                        <Label>新しいメールアドレス</Label>
                        <Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="new@example.com" className="rounded-xl h-11" />
                    </div>
                </CardContent>
                <CardFooter className="bg-slate-50/50 justify-end rounded-b-2xl p-4">
                    <Button onClick={handleUpdateEmail} disabled={saving || !newEmail} className="rounded-xl font-bold">変更を適用</Button>
                </CardFooter>
            </Card>

            <Card className="border-0 shadow-soft rounded-2xl">
                <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2"><Lock className="h-5 w-5 text-primary" /> パスワード変更</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid gap-2">
                        <Label>新しいパスワード</Label>
                        <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="rounded-xl h-11" />
                    </div>
                </CardContent>
                <CardFooter className="bg-slate-50/50 justify-end rounded-b-2xl p-4">
                    <Button onClick={handleUpdatePassword} disabled={saving || !newPassword} className="rounded-xl font-bold">パスワードを更新</Button>
                </CardFooter>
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