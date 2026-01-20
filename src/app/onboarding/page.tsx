"use client";

import { useState, useEffect, Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Mail, CheckCircle2, Loader2, ArrowLeft } from "lucide-react";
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
    // monthParam -> pinParam へ変更
    const pinParam = searchParams.get("pin");

    // 初期モードの設定: URLパラメータで create が指定されていなければ join (連携入力)
    const [mode, setMode] = useState<"create" | "join">(
        modeParam === "create" ? "create" : "join"
    );

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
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
        } catch (_e) { // eslint-disable-line @typescript-eslint/no-unused-vars
            toast.error("エラーが発生しました");
        } finally {
            setProcessingId(null);
        }
    };

    // 招待状リストコンポーネント
    const InvitationList = () => {
        if (loadingInvites || invitations.length === 0) return null;
        return (
            <div className="w-full bg-white border-2 border-green-500 rounded-3xl p-6 shadow-xl animate-bounce-in mb-6">
                <div className="flex items-center gap-3 text-green-700 font-bold mb-4 justify-center">
                    <Mail className="h-6 w-6" />
                    <span>あなた宛の招待が届いています！</span>
                </div>
                <div className="space-y-3">
                    {invitations.map(invite => (
                        <div key={invite.id} className="bg-green-50 p-4 rounded-xl flex justify-between items-center text-left">
                            <div>
                                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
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
        );
    };

    // チーム作成モード
    if (mode === "create") {
        return (
            <div className="max-w-lg w-full animate-in slide-in-from-right-4 fade-in duration-300">
                <Button variant="ghost" onClick={() => setMode("join")} className="mb-4 text-slate-400 hover:text-slate-600 hover:bg-transparent pl-0">
                    <ArrowLeft className="mr-2 h-4 w-4" /> チーム参加・連携に戻る
                </Button>
                <CreateTeamWizard />
            </div>
        );
    }

    // チーム参加モード (デフォルト)
    return (
        <div className="max-w-lg w-full animate-in fade-in zoom-in duration-300">
            {/* 招待があれば最上部に表示 */}
            <InvitationList />

            {/* 参加・連携フォーム（下に家族利用の案内含む） */}
            <JoinTeamForm
                initialCode={codeParam || ""}
                initialPin={pinParam || ""} // PINを渡す
            />

            {/* チーム作成への切り替え（控えめに） */}
            <div className="text-center mt-8 pb-8 space-y-2">
                <p className="text-xs text-slate-400 font-bold">監督・コーチ・代表者の方はこちら</p>
                <Button
                    variant="ghost"
                    onClick={() => setMode("create")}
                    className="text-slate-500 hover:text-primary underline decoration-slate-300 hover:decoration-primary underline-offset-4"
                >
                    または、チームを新しく作成する
                </Button>
            </div>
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