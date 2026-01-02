"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Loader2, Users, Baby } from "lucide-react";
import { getMemberFamilyDetails, FamilyDetails } from "@/actions/member-actions";

type Props = {
    children: React.ReactNode;
    teamId: string;
    targetId: string;
    type: 'member' | 'user';
};

export function MemberDetailModal({ children, teamId, targetId, type }: Props) {
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState<FamilyDetails | null>(null);

    const handleOpen = async (isOpen: boolean) => {
        setOpen(isOpen);
        if (isOpen && !data) {
            setLoading(true);
            try {
                const res = await getMemberFamilyDetails(teamId, targetId, type);
                setData(res);
            } catch (e) {
                console.error(e);
            } finally {
                setLoading(false);
            }
        }
    };

    return (
        <Dialog open={open} onOpenChange={handleOpen}>
            <DialogTrigger asChild className="cursor-pointer hover:opacity-80 transition-opacity">
                {children}
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="text-center">メンバー詳細</DialogTitle>
                </DialogHeader>

                {loading ? (
                    <div className="flex justify-center py-10">
                        <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    </div>
                ) : data ? (
                    <div className="space-y-6 py-2">
                        {/* 本人情報 */}
                        <div className="flex flex-col items-center gap-3">
                            <Avatar className="h-20 w-20 border-2 border-slate-100 shadow-md">
                                <AvatarImage src={data.self.avatar_url || ""} />
                                <AvatarFallback className="bg-slate-100 text-2xl font-bold text-slate-500">
                                    {data.self.name[0]}
                                </AvatarFallback>
                            </Avatar>
                            <div className="text-center">
                                <h3 className="text-xl font-extrabold text-slate-800">{data.self.name}</h3>
                                <Badge variant="secondary" className="mt-1">{data.self.role}</Badge>
                                {/* メールアドレス表示を削除 */}
                            </div>
                        </div>

                        {/* 保護者一覧 */}
                        {(data.parents.length > 0 || type === 'user') && (
                            <div className="space-y-3">
                                <div className="flex items-center gap-2 text-sm font-bold text-slate-500 border-b pb-1">
                                    <Users className="h-4 w-4" /> 保護者
                                </div>
                                <div className="grid gap-2">
                                    {/* type=userの時は自分自身はここには表示済み、parents配列は「他の保護者」 */}
                                    {data.parents.length > 0 ? data.parents.map(p => (
                                        <div key={p.id} className="flex items-center gap-3 p-2 rounded-xl bg-slate-50">
                                            <Avatar className="h-8 w-8 border border-white">
                                                <AvatarImage src={p.avatar_url || ""} />
                                                <AvatarFallback>{p.name[0]}</AvatarFallback>
                                            </Avatar>
                                            <div className="overflow-hidden">
                                                <div className="text-sm font-bold text-slate-700 truncate">{p.name}</div>
                                                {/* メールアドレス表示を削除 */}
                                            </div>
                                        </div>
                                    )) : (
                                        <p className="text-xs text-slate-400 py-1">
                                            {type === 'member' ? "登録されていません" : "他に登録されていません"}
                                        </p>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* 子供一覧 */}
                        {(data.children.length > 0 || type === 'member') && (
                            <div className="space-y-3">
                                <div className="flex items-center gap-2 text-sm font-bold text-slate-500 border-b pb-1">
                                    <Baby className="h-4 w-4" /> 選手 (子供)
                                </div>
                                <div className="grid gap-2">
                                    {data.children.length > 0 ? data.children.map(c => (
                                        <div key={c.id} className="flex items-center gap-3 p-2 rounded-xl bg-slate-50">
                                            <Avatar className="h-8 w-8 border border-white">
                                                <AvatarImage src={c.avatar_url || ""} />
                                                <AvatarFallback>{c.name[0]}</AvatarFallback>
                                            </Avatar>
                                            <div>
                                                <div className="text-sm font-bold text-slate-700">{c.name}</div>
                                            </div>
                                        </div>
                                    )) : (
                                        <p className="text-xs text-slate-400 py-1">
                                            {type === 'user' ? "登録されていません" : "他に登録されていません"}
                                        </p>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="text-center py-10 text-slate-400">データが見つかりません</div>
                )}
            </DialogContent>
        </Dialog>
    );
}