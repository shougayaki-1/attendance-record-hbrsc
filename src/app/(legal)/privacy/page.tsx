import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function PrivacyPage() {
    return (
        <div className="max-w-3xl mx-auto p-6 md:p-12 space-y-8">
            <Button variant="ghost" asChild className="mb-4">
                <Link href="/login"><ArrowLeft className="mr-2 h-4 w-4" /> 戻る</Link>
            </Button>

            <Card className="shadow-soft border-0 rounded-3xl">
                <CardHeader>
                    <CardTitle className="text-2xl font-bold">プライバシーポリシー</CardTitle>
                </CardHeader>
                <CardContent className="prose prose-slate max-w-none text-sm text-slate-600 space-y-4">
                    <p>Attendance Record（以下、「本サービス」）は、ユーザーの個人情報の取扱いについて、以下のとおりプライバシーポリシー（以下、「本ポリシー」）を定めます。</p>

                    <h3 className="text-lg font-bold text-slate-800">1. 収集する情報</h3>
                    <p>本サービスは、認証のためにGoogleアカウント情報（メールアドレス、氏名、プロフィール画像）およびユーザーが入力したチーム・メンバー情報を取得・保存します。</p>

                    <h3 className="text-lg font-bold text-slate-800">2. 利用目的</h3>
                    <ul className="list-disc pl-5">
                        <li>本サービスの提供・運営のため</li>
                        <li>ユーザーからのお問い合わせに回答するため</li>
                        <li>重要なお知らせなどのご連絡のため</li>
                    </ul>

                    <h3 className="text-lg font-bold text-slate-800">3. 第三者提供</h3>
                    <p>本サービスは、法令に基づく場合を除き、あらかじめユーザーの同意を得ることなく、第三者に個人情報を提供することはありません。</p>

                    <p className="pt-4 text-xs text-slate-400">最終更新日: 2025年1月1日</p>
                </CardContent>
            </Card>
        </div>
    );
}