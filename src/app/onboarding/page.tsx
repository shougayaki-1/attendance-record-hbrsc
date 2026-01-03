"use client";

import { useState, useEffect, Suspense } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Users, ShieldCheck, Mail, CheckCircle2, Loader2 } from "lucide-react";
import { CreateTeamWizard } from "./create-team-wizard";
import { JoinTeamForm } from "./join-team-form";
import { getMyInvitations } from "@/actions/user-actions";
import { acceptMemberInvite } from "@/actions/member-invite-actions";
import { toast } from "sonner";
import { useRouter, useSearchParams } from "next/navigation";

// クライアントコンポーネントの中身を分離
function OnboardingContent() {
    const router = useRouter();
    const searchParams = useSearchParams();

    // URLパラメータの取得
    const modeParam = searchParams.get("mode");
    const codeParam = searchParams.get("code");
    const monthParam = searchParams.get("month");

    // 初期モードの設定: URLパラメータで指定があればそれを優先
    const [mode, setMode] = useState<"select" | "create" | "join">(
        modeParam === "join" ? "join" : "select"
    );

    const [invitations, setInvitations] = useState<any[]>([]);
    const [loadingInvites, setLoadingInvites] = useState(true);
    const [processingId, setProcessingId] = useState<string | null>(null);

    // 初回ロード時に招待をチェック
    useEffect(() => {
        const checkInvites = async () => {
            try {
                const invites = await getMyInvitations();
                setInvitations(invites);
            } catch (e) {
                console.error(e);
            } finally {
                setLoadingInvites(false);
            }
        };
        checkInvites();
    }, []);

    const handleAccept = async (token: string, id: string) => {
        setProcessingId(id);
        try {
            const res = await acceptMemberInvite(token);
            if (res.success) {
                toast.success("チームに参加しました");
                setInvitations(prev => prev.filter(i => i.id !== id));
                if (invitations.length === 1) {
                    router.push("/");
                }
            } else {
                toast.error(res.message);
            }
        } catch (e) {
            toast.error("エラーが発生しました");
        } finally {
            setProcessingId(null);
        }
    };

    // モード選択画面
    if (mode === "select") {
        return (
            <div className="max-w-4xl w-full space-y-8 text-center animate-in fade-in zoom-in duration-300">

                <h1 className="text-2xl md:text-3xl font-extrabold text-slate-800">ようこそ！<br className="md:hidden" />まずは利用目的を教えてください</h1>

                {!loadingInvites && invitations.length > 0 && (
                    <div className="max-w-lg mx-auto bg-white border-2 border-green-500 rounded-3xl p-6 shadow-xl animate-bounce-in">
                        <div className="flex items-center gap-3 text-green-700 font-bold mb-4 justify-center">
                            <Mail className="h-6 w-6" />
                            <span>あなた宛の招待が届いています！</span>
                        </div>
                        <div className="space-y-3">
                            {invitations.map(invite => (
                                <div key={invite.id} className="bg-green-50 p-4 rounded-xl flex justify-between items-center text-left">
                                    <div>
                                        <div className="font-bold text-slate-800 text-lg">{(invite.teams as any)?.name}</div>
                                        <div className="text-xs text-slate-500">
                                            {invite.role === 'general' ? '選手として参加' : 'スタッフとして参加'}
                                        </div>
                                    </div>
                                    <Button
                                        onClick={() => handleAccept(invite.token, invite.id)}
                                        disabled={!!processingId}
                                        className="bg-green-600 hover:bg-green-700 font-bold rounded-xl shadow-md"
                                    >
                                        {processingId === invite.id ? <Loader2 className="animate-spin h-5 w-5" /> : <span className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5" /> 参加</span>}
                                    </Button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                <div className="grid md:grid-cols-2 gap-6 mt-8">
                    {/* 左側：管理者向け */}
                    <Card
                        className="p-8 cursor-pointer hover:border-primary hover:shadow-lg transition-all group text-left relative overflow-hidden rounded-3xl border-2 border-transparent"
                        onClick={() => setMode("create")}
                    >
                        <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                            <ShieldCheck size={150} />
                        </div>
                        <div className="bg-blue-100 w-16 h-16 rounded-2xl flex items-center justify-center text-blue-600 mb-6 group-hover:scale-110 transition-transform">
                            <ShieldCheck size={32} />
                        </div>
                        <h2 className="text-xl font-bold text-slate-800 mb-2">チームを作って管理する</h2>
                        <p className="text-slate-500 text-sm leading-relaxed mb-6 font-medium">
                            監督・コーチ・代表者の方はこちら。<br />
                            出欠確認、お知らせ配信、名簿管理を行えます。
                        </p>
                        <Button className="w-full font-bold h-12 rounded-xl text-base shadow-md">チームを作成する</Button>
                    </Card>

                    {/* 右側：保護者向け */}
                    <Card
                        className="p-8 cursor-pointer hover:border-green-500 hover:shadow-lg transition-all group text-left relative overflow-hidden rounded-3xl border-2 border-transparent"
                        onClick={() => setMode("join")}
                    >
                        <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                            <Users size={150} />
                        </div>
                        <div className="bg-green-100 w-16 h-16 rounded-2xl flex items-center justify-center text-green-600 mb-6 group-hover:scale-110 transition-transform">
                            <Users size={32} />
                        </div>
                        <h2 className="text-xl font-bold text-slate-800 mb-2">チームに参加・連携する</h2>
                        <p className="text-slate-500 text-sm leading-relaxed mb-6 font-medium">
                            保護者・選手の方はこちら。<br />
                            チームから配布された「連携コード」を入力します。
                        </p>
                        <Button variant="outline" className="w-full font-bold h-12 rounded-xl text-base border-green-200 text-green-700 hover:bg-green-50 hover:text-green-800">
                            {invitations.length > 0 ? "他のコードを入力する" : "コードを入力する"}
                        </Button>
                    </Card>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-lg w-full animate-in slide-in-from-right-4 fade-in duration-300">
            <Button variant="ghost" onClick={() => setMode("select")} className="mb-4 text-slate-400 hover:text-slate-600 hover:bg-transparent pl-0">
                ← 戻る
            </Button>
            {mode === "create" ? <CreateTeamWizard /> : (
                <JoinTeamForm
                    initialCode={codeParam || ""}
                    initialMonth={monthParam || ""}
                />
            )}
        </div>
    );
}

export default function OnboardingPage() {
    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
            {/* useSearchParamsを使うためSuspenseでラップ */}
            <Suspense fallback={<div className="flex justify-center"><Loader2 className="h-8 w-8 animate-spin text-slate-300" /></div>}>
                <OnboardingContent />
            </Suspense>
        </div>
    );
}