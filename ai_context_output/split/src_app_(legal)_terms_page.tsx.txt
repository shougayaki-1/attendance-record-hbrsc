import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function TermsPage() {
    return (
        <div className="max-w-3xl mx-auto p-6 md:p-12 space-y-8">
            <Button variant="ghost" asChild className="mb-4">
                <Link href="/login"><ArrowLeft className="mr-2 h-4 w-4" /> 戻る</Link>
            </Button>

            <Card className="shadow-soft border-0 rounded-3xl">
                <CardHeader>
                    <CardTitle className="text-2xl font-bold">利用規約</CardTitle>
                </CardHeader>
                <CardContent className="prose prose-slate max-w-none text-sm text-slate-600 space-y-4">
                    <p>この利用規約（以下、「本規約」といいます。）は、Attendance Record（以下、「本サービス」といいます。）の利用条件を定めるものです。</p>

                    <h3 className="text-lg font-bold text-slate-800">第1条（適用）</h3>
                    <p>本規約は、ユーザーと本サービス運営者との間の、本サービスの利用に関わる一切の関係に適用されるものとします。</p>

                    <h3 className="text-lg font-bold text-slate-800">第2条（禁止事項）</h3>
                    <ul className="list-disc pl-5">
                        <li>法令または公序良俗に違反する行為</li>
                        <li>犯罪行為に関連する行為</li>
                        <li>本サービスのサーバーまたはネットワークの機能を破壊したり、妨害したりする行為</li>
                        <li>他のユーザーに関する個人情報等を収集または蓄積する行為</li>
                    </ul>

                    <h3 className="text-lg font-bold text-slate-800">第3条（免責事項）</h3>
                    <p>本サービスは、ユーザーに対し、特定の目的に適合すること、期待する機能・商品的価値・正確性・有用性を有することについて、何ら保証するものではありません。</p>

                    <p className="pt-4 text-xs text-slate-400">最終更新日: 2025年1月1日</p>
                </CardContent>
            </Card>
        </div>
    );
}