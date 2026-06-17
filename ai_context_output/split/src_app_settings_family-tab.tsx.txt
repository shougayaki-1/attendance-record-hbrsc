"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/components/confirm-dialog";
import { createFamilyAction, deleteFamilyAction, transferFamilyOwnership, addFamilyEmail, removeFamilyEmail } from "@/actions/family-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { OptimizedAvatar } from "@/components/optimized-avatar";
import { Home, Smile, Users, Trash2, Plus, Loader2, UserCheck, Mail, Smartphone, ArrowRight, Zap } from "lucide-react";
import { ClaimMemberDialog } from "@/components/claim-member-dialog";
import { FamilyNameForm } from "@/components/family-name-form";
import { InviteButton } from "@/components/invite-button";
import { LeaveFamilyButton } from "@/components/leave-family-button";
import { RemoveMemberButton } from "@/components/remove-member-button";
import { UnlinkButton } from "@/components/unlink-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import { TOAST } from "@/lib/messages";

type Props = {
    userId: string;
    familyData: {
        id: string;
        name: string | null;
        ownerId: string | null;
        additionalEmails: string[];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        members: any[];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        children: any[];
    } | null;
};

export function FamilyTab({ userId, familyData }: Props) {
    const router = useRouter();
    const confirm = useConfirm();
    const [isDeleting, setIsDeleting] = useState(false);
    const [isTransferring, setIsTransferring] = useState(false);
    const [newOwnerId, setNewOwnerId] = useState<string>("");
    
    // メール追加用State
    const [isEmailAdding, setIsEmailAdding] = useState(false);
    const [addEmailOpen, setAddEmailOpen] = useState(false);

    // 家族グループがない場合
    if (!familyData) {
        return (
            <div className="space-y-6">
                <Card className="border-0 shadow-soft rounded-2xl text-center py-10 bg-slate-50/50">
                    <CardContent className="flex flex-col items-center gap-4">
                        <div className="bg-primary/10 p-4 rounded-full text-primary">
                            <Home className="h-8 w-8" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-slate-800">お子様と連携する</h2>
                            <p className="text-sm text-slate-500 mt-1 leading-relaxed">
                                チームから配布されたコードを入力して、<br />
                                お子様のデータを連携してください。
                            </p>
                        </div>
                        <div className="flex flex-col gap-3 w-full max-w-xs">
                            <ClaimMemberDialog>
                                <Button className="w-full rounded-xl font-bold bg-primary hover:bg-primary/90 h-12 shadow-md">
                                    <Smile className="mr-2 h-5 w-5" /> コードを入力して連携
                                </Button>
                            </ClaimMemberDialog>
                            
                            <div className="relative py-2">
                                <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-slate-200" /></div>
                                <div className="relative flex justify-center text-xs"><span className="bg-slate-50 px-2 text-slate-400">または</span></div>
                            </div>

                            <form action={createFamilyAction}>
                                <Button type="submit" variant="outline" className="w-full rounded-xl font-bold border-slate-300 text-slate-600 hover:text-primary hover:bg-white h-12">
                                    <Plus className="mr-2 h-5 w-5" /> グループのみ作成
                                </Button>
                            </form>
                        </div>
                    </CardContent>
                </Card>

                <Alert className="bg-blue-50 border-blue-100">
                    <AlertTitle className="text-sm font-bold text-blue-800">パートナーから招待された場合</AlertTitle>
                    <AlertDescription className="text-xs text-blue-600 mt-1">
                        招待リンクやQRコードを受け取っている場合は、ここでの操作は不要です。<br />
                        そのリンクを開いて参加してください。
                    </AlertDescription>
                </Alert>
            </div>
        );
    }

    const isOwner = familyData.ownerId === userId;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const otherMembers = familyData.members.filter((m: any) => m.id !== userId);

    // --- Actions ---

    const handleDeleteFamily = async () => {
        if (!(await confirm({
            title: "共有設定の解除",
            description: "共有設定を解除し、グループを削除しますか？\n子供との連携も解除されます。",
            confirmText: "解除する",
            variant: "destructive",
        }))) return;
        setIsDeleting(true);
        try {
            await deleteFamilyAction(familyData.id);
            toast.success(TOAST.DELETE_SUCCESS);
        } catch (_e) { // eslint-disable-line @typescript-eslint/no-unused-vars
            toast.error("削除に失敗しました");
            setIsDeleting(false);
        }
    };

    const handleTransfer = async () => {
        if (!newOwnerId) return;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const targetMember = otherMembers.find((m: any) => m.id === newOwnerId);
        if (!(await confirm({
            title: "管理者権限の譲渡",
            description: `管理者権限を「${targetMember?.name}」さんに譲渡しますか？`,
            confirmText: "譲渡する",
        }))) return;

        setIsTransferring(true);
        try {
            const res = await transferFamilyOwnership(familyData.id, newOwnerId);
            if (res.error) {
                toast.error(res.error);
            } else {
                toast.success("権限を譲渡しました");
                setNewOwnerId("");
                router.refresh();
            }
        } catch (_e) { // eslint-disable-line @typescript-eslint/no-unused-vars
            toast.error("エラーが発生しました");
        } finally {
            setIsTransferring(false);
        }
    };

    const handleAddEmail = async (formData: FormData) => {
        setIsEmailAdding(true);
        try {
            const res = await addFamilyEmail(formData);
            if (res.error) {
                toast.error(res.error);
            } else {
                toast.success("メールアドレスを追加しました");
                setAddEmailOpen(false);
            }
        } catch {
            toast.error("エラーが発生しました");
        } finally {
            setIsEmailAdding(false);
        }
    };

    const handleRemoveEmail = async (email: string) => {
        if (!(await confirm({
            title: "通知先の削除",
            description: `通知先「${email}」を削除しますか？`,
            confirmText: "削除する",
            variant: "destructive",
        }))) return;
        try {
            const res = await removeFamilyEmail(email);
            if (res.error) toast.error(res.error);
            else toast.success(TOAST.DELETE_SUCCESS);
        } catch {
            toast.error("エラーが発生しました");
        }
    };

    return (
        <div className="space-y-6">
            {/* 子供（連携中メンバー） */}
            <Card className="border-0 shadow-soft rounded-2xl">
                <CardHeader>
                    <div className="flex items-center gap-2">
                        <div className="p-2 bg-green-50 rounded-lg text-green-600"><Smile className="h-5 w-5" /></div>
                        <CardTitle className="text-lg text-slate-800">連携中のメンバー (子供)</CardTitle>
                    </div>
                    <CardDescription>
                        現在連携しているお子様のアカウントです。
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {familyData.children.length > 0 ? (
                        <div className="space-y-2 border border-slate-100 rounded-xl p-3 bg-slate-50/50">
                            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                            {familyData.children.map((child: any) => (
                                <div key={child.id} className="flex justify-between items-center p-3 bg-white rounded-lg shadow-sm border border-slate-100">
                                    <div className="flex items-center gap-3">
                                        <OptimizedAvatar
                                            src={child.avatar_url}
                                            fallback={child.name[0]}
                                            className="h-8 w-8 border border-slate-100"
                                        />
                                        <div>
                                            <div className="font-bold text-sm text-slate-700">{child.name}</div>
                                            <Badge variant="outline" className="bg-slate-50 text-[10px] font-normal border-slate-200 mt-0.5">
                                                {child.teams?.name}
                                            </Badge>
                                        </div>
                                    </div>
                                    <UnlinkButton memberId={child.id} memberName={child.name} />
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-6 text-sm text-slate-400 border-2 border-dashed border-slate-100 rounded-xl bg-slate-50/30">
                            連携されていません
                        </div>
                    )}

                    <div className="pt-2">
                        <ClaimMemberDialog>
                            <Button variant="outline" className="w-full rounded-xl border-dashed border-2 border-green-200 text-green-700 hover:bg-green-50 font-bold h-11">
                                <Plus className="mr-2 h-4 w-4" /> メンバーを追加連携する
                            </Button>
                        </ClaimMemberDialog>
                    </div>
                </CardContent>
            </Card>

            {/* 通知・共有設定（ハイブリッドUI） */}
            <Card className="border-0 shadow-soft rounded-2xl">
                <CardHeader>
                    <div className="flex items-center gap-2">
                        <div className="p-2 bg-blue-50 rounded-lg text-blue-600"><Users className="h-5 w-5" /></div>
                        <CardTitle className="text-lg text-slate-800">通知・共有リスト</CardTitle>
                    </div>
                    <CardDescription>このアカウント以外に通知を受け取る人を設定します。</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="space-y-3">
                        {/* アプリ連携ユーザー */}
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        {familyData.members.map((member: any) => (
                            <div key={member.id} className="flex items-center justify-between p-3 bg-white rounded-xl border border-slate-100 shadow-sm">
                                <div className="flex items-center gap-3">
                                    <OptimizedAvatar
                                        src={member.avatar_url}
                                        fallback={member.name?.[0] || "?"}
                                        className="h-10 w-10 border border-slate-100"
                                    />
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="font-bold text-sm text-slate-800">{member.name}</span>
                                            {member.id === userId && <Badge variant="secondary" className="text-[10px] h-5">YOU</Badge>}
                                        </div>
                                        <div className="flex items-center gap-1 text-xs text-blue-600 font-medium">
                                            <Smartphone className="h-3 w-3" /> アプリ共有 + メール通知
                                        </div>
                                    </div>
                                </div>
                                {isOwner && member.id !== userId && (
                                    <RemoveMemberButton userId={member.id} userName={member.name || "メンバー"} />
                                )}
                            </div>
                        ))}

                        {/* メールのみのユーザー */}
                        {familyData.additionalEmails?.map((email: string, i: number) => (
                            <div key={i} className="flex items-center justify-between p-3 bg-slate-50/50 rounded-xl border border-slate-100 border-dashed">
                                <div className="flex items-center gap-3 pl-1">
                                    <div className="h-10 w-10 rounded-full bg-orange-100 flex items-center justify-center text-orange-600">
                                        <Mail className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <div className="font-bold text-sm text-slate-700 truncate max-w-[150px] sm:max-w-[200px]">{email}</div>
                                        <div className="flex items-center gap-1 text-xs text-orange-600 font-medium">
                                            <Zap className="h-3 w-3" /> アカウント不要
                                        </div>
                                    </div>
                                </div>
                                <Button variant="ghost" size="icon" onClick={() => handleRemoveEmail(email)} className="text-slate-400 hover:text-red-500">
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>
                        ))}
                    </div>

                    <div className="pt-4 border-t">
                        {/* 追加ダイアログ (コース選択) */}
                        <Dialog>
                            <DialogTrigger asChild>
                                <Button className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 font-bold shadow-md h-12 text-white">
                                    <Plus className="mr-2 h-5 w-5" /> 通知先を追加する
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="sm:max-w-lg">
                                <DialogHeader>
                                    <DialogTitle className="text-center text-xl">追加方法を選択</DialogTitle>
                                    <DialogDescription className="text-center">
                                        用途に合わせて2つの方法から選べます
                                    </DialogDescription>
                                </DialogHeader>
                                
                                <div className="grid gap-4 py-4">
                                    {/* Aコース: アプリ共有 */}
                                    <Dialog>
                                        <DialogTrigger asChild>
                                            <div className="flex items-center gap-4 p-4 rounded-2xl border-2 border-slate-100 hover:border-blue-500 hover:bg-blue-50 transition-all cursor-pointer group text-left">
                                                <div className="p-3 bg-blue-100 text-blue-600 rounded-full shrink-0 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                                                    <Smartphone className="h-6 w-6" />
                                                </div>
                                                <div className="flex-1">
                                                    <div className="font-bold text-slate-800 text-lg group-hover:text-blue-700">しっかり共有</div>
                                                    <div className="text-xs text-slate-500 mt-1">
                                                        アプリで予定確認・過去履歴・プッシュ通知も利用可能。<br/>
                                                        <strong>パパ・ママ・パートナー向け。</strong>
                                                    </div>
                                                </div>
                                                <ArrowRight className="text-slate-300 group-hover:text-blue-500" />
                                            </div>
                                        </DialogTrigger>
                                        <DialogContent>
                                            <DialogHeader>
                                                <DialogTitle>パートナーを招待</DialogTitle>
                                                <DialogDescription>
                                                    以下の方法で招待リンクを送ってください。<br/>
                                                    相手がアプリを始めると自動的に連携されます。
                                                </DialogDescription>
                                            </DialogHeader>
                                            <InviteButton familyId={familyData.id} />
                                        </DialogContent>
                                    </Dialog>

                                    {/* Bコース: メールのみ */}
                                    <Dialog open={addEmailOpen} onOpenChange={setAddEmailOpen}>
                                        <DialogTrigger asChild>
                                            <div className="flex items-center gap-4 p-4 rounded-2xl border-2 border-slate-100 hover:border-orange-500 hover:bg-orange-50 transition-all cursor-pointer group text-left">
                                                <div className="p-3 bg-orange-100 text-orange-600 rounded-full shrink-0 group-hover:bg-orange-600 group-hover:text-white transition-colors">
                                                    <Mail className="h-6 w-6" />
                                                </div>
                                                <div className="flex-1">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <span className="font-bold text-slate-800 text-lg group-hover:text-orange-700">メール通知のみ</span>
                                                        <Badge className="bg-orange-100 text-orange-700 border-orange-200 text-[10px] hover:bg-orange-200">
                                                            アカウント不要
                                                        </Badge>
                                                    </div>
                                                    <div className="text-xs text-slate-500 mt-1">
                                                        登録なしで簡単。届いたメールのリンクから回答するだけ。<br/>
                                                        <strong>祖父母・ガラケー・会社アドレス向け。</strong>
                                                    </div>
                                                </div>
                                                <ArrowRight className="text-slate-300 group-hover:text-orange-500" />
                                            </div>
                                        </DialogTrigger>
                                        <DialogContent>
                                            <DialogHeader>
                                                <DialogTitle>メールアドレスを追加</DialogTitle>
                                                <DialogDescription>
                                                    ここに登録したアドレスへ、チームからのお知らせが届きます。<br/>
                                                    アカウント登録は不要です。
                                                </DialogDescription>
                                            </DialogHeader>
                                            <form action={handleAddEmail} className="space-y-4 py-2">
                                                <Input name="email" type="email" placeholder="メールアドレスを入力" required className="rounded-xl h-12" />
                                                <Button type="submit" disabled={isEmailAdding} className="w-full rounded-xl font-bold bg-orange-600 hover:bg-orange-700 h-12">
                                                    {isEmailAdding && <Loader2 className="animate-spin mr-2 h-4 w-4" />}
                                                    追加する
                                                </Button>
                                            </form>
                                        </DialogContent>
                                    </Dialog>
                                </div>
                            </DialogContent>
                        </Dialog>
                    </div>
                </CardContent>

                {!isOwner && (
                    <CardFooter className="bg-slate-50/50 rounded-b-2xl p-4 flex justify-center">
                        <LeaveFamilyButton />
                    </CardFooter>
                )}
            </Card>

            {/* 詳細設定 (グループ名変更など) */}
            <div className="text-center pt-8 pb-4">
                <Dialog>
                    <DialogTrigger asChild>
                        <Button variant="ghost" className="text-slate-400 hover:text-slate-600 text-xs">
                            詳細設定 (グループ名変更・権限譲渡・削除)
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="max-h-[80vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle>詳細設定</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-6 py-4">
                            <div className="space-y-2">
                                <h4 className="font-bold text-sm text-slate-700">グループ名変更</h4>
                                <FamilyNameForm familyId={familyData.id} initialName={familyData.name || ""} />
                            </div>

                            {isOwner && otherMembers.length > 0 && (
                                <div className="space-y-2 pt-4 border-t">
                                    <h4 className="font-bold text-sm text-amber-700 flex items-center gap-1"><UserCheck className="h-4 w-4" /> 管理者権限の譲渡</h4>
                                    <div className="flex gap-2">
                                        <Select value={newOwnerId} onValueChange={setNewOwnerId}>
                                            <SelectTrigger className="flex-1"><SelectValue placeholder="メンバーを選択" /></SelectTrigger>
                                            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                                            <SelectContent>{otherMembers.map((m: any) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}</SelectContent>
                                        </Select>
                                        <Button onClick={handleTransfer} disabled={isTransferring || !newOwnerId} size="sm" className="bg-amber-600 hover:bg-amber-700 text-white font-bold">実行</Button>
                                    </div>
                                </div>
                            )}

                            {isOwner && (
                                <div className="space-y-2 pt-4 border-t">
                                    <h4 className="font-bold text-sm text-red-600 flex items-center gap-1"><Trash2 className="h-4 w-4" /> グループ削除</h4>
                                    <Button variant="destructive" onClick={handleDeleteFamily} disabled={isDeleting} className="w-full font-bold">
                                        {isDeleting && <Loader2 className="animate-spin mr-2 h-4 w-4" />} 削除する
                                    </Button>
                                </div>
                            )}
                        </div>
                    </DialogContent>
                </Dialog>
            </div>
        </div>
    );
}