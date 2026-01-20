import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { CheckSquare, Mail, Users, Calendar, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Metadata } from "next";

export const metadata: Metadata = {
    title: "ヘルプ・使い方 | Attendance",
    description: "Attendanceアプリの使い方ガイドとよくある質問。",
};

export default function HelpPage() {
    return (
        <div className="max-w-3xl mx-auto p-6 md:p-12 space-y-8">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl md:text-3xl font-extrabold text-slate-800 flex items-center gap-3">
                    <CheckSquare className="h-8 w-8 text-primary" />
                    ヘルプ・サポート
                </h1>
                <Button variant="ghost" asChild>
                    <Link href="/"><ArrowLeft className="mr-2 h-4 w-4" /> ホームへ戻る</Link>
                </Button>
            </div>

            <section className="space-y-6">
                <h2 className="text-xl font-bold text-slate-700 border-b pb-2">基本的な使い方</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Card className="border-0 shadow-soft bg-blue-50/50">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-lg flex items-center gap-2 text-blue-700">
                                <Users className="h-5 w-5" /> チームに参加する
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-sm text-slate-600 space-y-2">
                            <p>チーム管理者から招待メールやLINEを受け取ります。</p>
                            <p>
                                リンクを開き、記載されている<strong>「連携コード」</strong>と<strong>「PIN」</strong>を入力すると参加完了です。<br />
                                <span className="text-xs text-slate-400">※QRコードを読み取るだけで参加できる場合もあります。</span>
                            </p>
                        </CardContent>
                    </Card>

                    <Card className="border-0 shadow-soft bg-green-50/50">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-lg flex items-center gap-2 text-green-700">
                                <CheckSquare className="h-5 w-5" /> 出欠を回答する
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-sm text-slate-600 space-y-2">
                            <p>イベントの案内メールが届いたら、リンクをタップします。</p>
                            <p>
                                <strong>ログインは不要です。</strong><br />
                                開いた画面で「出席」「欠席」などのボタンを押すだけで回答が完了します。
                            </p>
                        </CardContent>
                    </Card>

                    <Card className="border-0 shadow-soft bg-orange-50/50">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-lg flex items-center gap-2 text-orange-700">
                                <Calendar className="h-5 w-5" /> 予定を確認する
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-sm text-slate-600 space-y-2">
                            <p>アプリ（ホーム画面に追加した場合）またはブックマークからいつでも予定を確認できます。</p>
                            <p>
                                自分のスマホのカレンダーに予定を同期させることも可能です。<br />
                                <Link href="/profile" className="text-primary hover:underline">設定画面</Link>からURLを取得してください。
                            </p>
                        </CardContent>
                    </Card>

                    <Card className="border-0 shadow-soft bg-slate-50">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-lg flex items-center gap-2 text-slate-700">
                                <Mail className="h-5 w-5" /> メールが届かない場合
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-sm text-slate-600 space-y-2">
                            <p>迷惑メールフォルダに入っていないか確認してください。</p>
                            <p>
                                キャリアメール（docomo, au, softbank）の場合、受信拒否設定により届かないことがあります。<br />
                                別のメールアドレス（Gmail等）への変更をおすすめします。
                            </p>
                        </CardContent>
                    </Card>
                </div>
            </section>

            <section className="space-y-6">
                <h2 className="text-xl font-bold text-slate-700 border-b pb-2">よくある質問</h2>
                <Accordion type="single" collapsible className="w-full">
                    <AccordionItem value="item-1">
                        <AccordionTrigger>パスワードを忘れました</AccordionTrigger>
                        <AccordionContent>
                            ログイン画面の「パスワードを忘れた場合」から再設定が可能です。メールアドレスを入力して送信してください。<br />
                            ※ログイン不要で利用している場合はパスワードの設定自体がありません。
                        </AccordionContent>
                    </AccordionItem>
                    <AccordionItem value="item-2">
                        <AccordionTrigger>機種変更をした場合は？</AccordionTrigger>
                        <AccordionContent>
                            アカウントを作成済み（ログインして利用）の場合は、新しい端末でログインすればデータを引き継げます。<br />
                            ログイン不要で利用していた場合は、再度チーム管理者から招待リンクを送ってもらうか、新しい端末で改めて連携操作を行ってください。
                        </AccordionContent>
                    </AccordionItem>
                    <AccordionItem value="item-3">
                        <AccordionTrigger>家族で予定を共有したい</AccordionTrigger>
                        <AccordionContent>
                            ログイン後、メニューの「設定」＞「家族・子供」タブから、配偶者やパートナーを招待できます。<br />
                            招待された家族も同じ子供の予定を確認・回答できるようになります。
                        </AccordionContent>
                    </AccordionItem>
                    <AccordionItem value="item-4">
                        <AccordionTrigger>退会したい（チームを抜けたい）</AccordionTrigger>
                        <AccordionContent>
                            チームからの脱退は、チーム管理者に連絡してください。<br />
                            アカウント自体の削除は、メニューの「設定」＞「アカウント」タブの一番下にある「アカウント削除」から行えます。
                        </AccordionContent>
                    </AccordionItem>
                </Accordion>
            </section>

            <div className="bg-slate-100 p-6 rounded-2xl text-center space-y-4">
                <h3 className="font-bold text-slate-800">解決しない場合</h3>
                <p className="text-sm text-slate-600">
                    チームの管理者、または運営コーチにお問い合わせください。<br />
                    システム自体の不具合と思われる場合は、管理者経由でサポートへご連絡ください。
                </p>
            </div>
        </div>
    );
}