"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
    CheckSquare,
    Mail,
    Smartphone,
    WifiOff,
    Shield,
    Calendar,
    BellRing,
    Users,
    BarChart3,
    QrCode,
    ArrowRight,
    CheckCircle2,
    Lock,
    MapPin,
    Clock,
    LogOut,
    XCircle,
    Info,
    Menu,
    TrendingUp,
    PieChart as PieIcon,
    Smile,
    UserPlus,
    FileText,
    Copy,
    CalendarClock,
    Bell // ここに追加
} from "lucide-react";

// スタートアップダイアログの内容コンポーネント
function StartDialogContent() {
    return (
        <DialogContent className="sm:max-w-md p-6 rounded-2xl">
            <DialogHeader className="mb-4">
                <DialogTitle className="text-center text-xl font-bold text-slate-800">
                    どちらで始めますか？
                </DialogTitle>
            </DialogHeader>
            <div className="grid gap-4">
                {/* 管理者向けリンク: ログイン後、チーム作成モードへ */}
                <Link
                    href="/login?next=/onboarding%3Fmode%3Dcreate"
                    className="flex items-center gap-4 p-4 rounded-2xl border-2 border-slate-100 hover:border-blue-500 hover:bg-blue-50 transition-all group"
                >
                    <div className="p-3 bg-blue-100 text-blue-600 rounded-full group-hover:bg-blue-600 group-hover:text-white transition-colors shrink-0">
                        <UserPlus className="h-6 w-6" />
                    </div>
                    <div>
                        <div className="font-bold text-slate-800 text-lg group-hover:text-blue-700">チーム管理者</div>
                        <div className="text-xs text-slate-500">新しくチームを作成・運営する</div>
                    </div>
                    <ArrowRight className="ml-auto text-slate-300 group-hover:text-blue-500" />
                </Link>

                {/* 保護者向けリンク: ログイン後、参加モードへ */}
                <Link
                    href="/login?next=/onboarding%3Fmode%3Djoin"
                    className="flex items-center gap-4 p-4 rounded-2xl border-2 border-slate-100 hover:border-green-500 hover:bg-green-50 transition-all group"
                >
                    <div className="p-3 bg-green-100 text-green-600 rounded-full group-hover:bg-green-600 group-hover:text-white transition-colors shrink-0">
                        <Smile className="h-6 w-6" />
                    </div>
                    <div>
                        <div className="font-bold text-slate-800 text-lg group-hover:text-green-700">保護者・メンバー</div>
                        <div className="text-xs text-slate-500">招待コードを入力して参加する</div>
                    </div>
                    <ArrowRight className="ml-auto text-slate-300 group-hover:text-green-500" />
                </Link>
            </div>
        </DialogContent>
    );
}

export function LandingPage() {
    return (
        <div className="flex flex-col min-h-screen bg-[#F8F9FA] text-slate-800 font-sans">
            {/* Header */}
            <header className="sticky top-0 z-50 w-full border-b bg-white/80 backdrop-blur-md">
                <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-6">
                    <div className="flex items-center gap-2 font-bold text-xl text-blue-700">
                        <CheckSquare className="h-6 w-6" />
                        <span>Attendance</span>
                    </div>
                    <nav className="flex gap-4 sm:gap-6 items-center">
                        <Link className="text-sm font-medium hover:text-blue-600 transition-colors" href="/login">
                            ログイン
                        </Link>
                        {/* ヘッダーのボタンもダイアログ起動に変更 */}
                        <Dialog>
                            <DialogTrigger asChild>
                                <Button size="sm" className="hidden sm:inline-flex rounded-xl font-bold bg-blue-600 hover:bg-blue-700">
                                    はじめる
                                </Button>
                            </DialogTrigger>
                            <StartDialogContent />
                        </Dialog>
                    </nav>
                </div>
            </header>

            <main className="flex-1">
                {/* 1. ヒーローセクション */}
                <section className="w-full py-16 md:py-24 lg:py-32 bg-white text-center overflow-hidden relative">
                    <div className="container px-4 md:px-6 mx-auto relative z-10">
                        <div className="flex flex-col items-center space-y-6 max-w-4xl mx-auto mb-12">
                            <Badge variant="outline" className="px-4 py-1 text-blue-600 border-blue-200 bg-blue-50 mb-2 animate-in fade-in slide-in-from-bottom-4 duration-700">
                                チーム運営を、もっとスマートに。
                            </Badge>
                            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl text-slate-900 leading-tight animate-in fade-in slide-in-from-bottom-6 duration-700 delay-100">
                                「パスワード、忘れた」は<br className="hidden sm:block" />
                                <span className="text-blue-600">もう言わせない。</span>
                            </h1>
                            <p className="mx-auto max-w-[700px] text-slate-500 md:text-xl font-medium animate-in fade-in slide-in-from-bottom-8 duration-700 delay-200 leading-relaxed">
                                <strong>メールのリンクをタップするだけ。</strong><br />
                                最も回答率の高い、チーム出欠管理プラットフォーム。<br />
                                アプリのインストールも、ログインも不要。<br className="hidden md:inline" />
                                ITが苦手な保護者でも、忙しい共働き家庭でも、これなら確実に回答してくれます。
                            </p>
                            <div className="space-x-4 pt-4 animate-in fade-in zoom-in duration-700 delay-300">
                                {/* メインCTAボタンの変更 */}
                                <Dialog>
                                    <DialogTrigger asChild>
                                        <Button className="h-14 px-10 rounded-full font-bold text-lg shadow-xl bg-blue-600 hover:bg-blue-700 transition-all hover:scale-105">
                                            はじめる <ArrowRight className="ml-2 h-5 w-5" />
                                        </Button>
                                    </DialogTrigger>
                                    <StartDialogContent />
                                </Dialog>
                            </div>
                        </div>

                        {/* スマホ画面モック */}
                        <div className="mx-auto max-w-xs sm:max-w-sm relative animate-in fade-in slide-in-from-bottom-10 duration-1000 delay-500 transform hover:scale-[1.02] transition-transform">
                            <div className="bg-slate-900 rounded-[3rem] p-3 shadow-2xl border-4 border-slate-200">
                                <div className="bg-[#F8F9FA] rounded-[2.5rem] overflow-hidden aspect-[9/19] relative flex flex-col border border-slate-200 text-left">
                                    <div className="h-12 bg-white flex items-center justify-between px-6 border-b text-slate-800 shrink-0">
                                        <div className="text-xs font-bold">Attendance</div>
                                        <Menu className="h-4 w-4 text-slate-400" />
                                    </div>
                                    <div className="flex-1 p-4 space-y-4 overflow-hidden relative">
                                        <div className="bg-blue-50 border border-blue-100 p-3 rounded-xl flex items-start gap-2">
                                            <Info className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                                            <div className="text-[10px] text-blue-800">
                                                <p className="font-bold">簡単出欠回答</p>
                                                <p className="opacity-80">ログイン不要で出欠を入力できます。</p>
                                            </div>
                                        </div>
                                        <Card className="border-0 shadow-sm rounded-2xl bg-white">
                                            <CardHeader className="p-4 pb-2">
                                                <div className="text-[10px] text-slate-500 font-bold mb-1">ホワイトベアーズ</div>
                                                <CardTitle className="text-base font-bold">週末合同練習</CardTitle>
                                            </CardHeader>
                                            <CardContent className="p-4 pt-2 space-y-2">
                                                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                                                    <Calendar className="h-4 w-4 text-primary" />
                                                    <span>5月25日 (土) 09:00</span>
                                                </div>
                                                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                                                    <MapPin className="h-4 w-4 text-orange-500" />
                                                    <span>市民グラウンド</span>
                                                </div>
                                            </CardContent>
                                        </Card>
                                        <div className="space-y-2">
                                            <h2 className="text-xs font-bold text-slate-800 ml-1">あなたの回答</h2>
                                            <Card className="border-2 border-primary/10 overflow-hidden shadow-sm">
                                                <div className="bg-primary/5 px-3 py-2 flex items-center gap-2 border-b border-primary/10">
                                                    <Avatar className="h-6 w-6">
                                                        <AvatarImage src="" />
                                                        <AvatarFallback className="text-[10px] bg-white text-primary font-bold">太</AvatarFallback>
                                                    </Avatar>
                                                    <span className="font-bold text-xs text-primary">佐藤 太郎</span>
                                                </div>
                                                <div className="p-3">
                                                    <div className="w-full grid grid-cols-4 gap-1">
                                                        <div className="flex flex-col items-center gap-1 p-2 rounded-lg bg-green-600 text-white shadow-md border border-green-600">
                                                            <CheckCircle2 className="h-4 w-4" />
                                                            <span className="text-[9px] font-bold">出席</span>
                                                        </div>
                                                        <div className="flex flex-col items-center gap-1 p-2 rounded-lg border border-slate-100 text-slate-400 bg-white opacity-60">
                                                            <Clock className="h-4 w-4" />
                                                            <span className="text-[9px] font-bold">遅刻</span>
                                                        </div>
                                                        <div className="flex flex-col items-center gap-1 p-2 rounded-lg border border-slate-100 text-slate-400 bg-white opacity-60">
                                                            <LogOut className="h-4 w-4" />
                                                            <span className="text-[9px] font-bold">早退</span>
                                                        </div>
                                                        <div className="flex flex-col items-center gap-1 p-2 rounded-lg border border-slate-100 text-slate-400 bg-white opacity-60">
                                                            <XCircle className="h-4 w-4" />
                                                            <span className="text-[9px] font-bold">欠席</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </Card>
                                        </div>
                                        <div className="absolute top-[65%] left-[20%] w-8 h-8 bg-white/50 rounded-full border-2 border-slate-400/50 animate-ping pointer-events-none"></div>
                                        <div className="absolute top-[65%] left-[20%] w-8 h-8 bg-white/20 rounded-full pointer-events-none">
                                            <div className="absolute -bottom-6 -right-6 bg-slate-800 text-white text-[10px] px-2 py-1 rounded shadow-lg whitespace-nowrap">
                                                Tap!
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    {/* 背景装飾 */}
                    <div className="absolute top-0 left-0 w-full h-full overflow-hidden -z-10 pointer-events-none">
                        <div className="absolute -top-[20%] -right-[10%] w-[50%] h-[50%] bg-blue-100/50 rounded-full blur-3xl"></div>
                        <div className="absolute top-[40%] -left-[10%] w-[40%] h-[40%] bg-indigo-100/50 rounded-full blur-3xl"></div>
                    </div>
                </section>

                {/* 2. 保護者メリット - Magic Link */}
                <section className="w-full py-16 md:py-24 bg-slate-50">
                    <div className="container px-4 md:px-6 mx-auto">
                        <div className="text-center mb-16 space-y-4">
                            <h2 className="text-3xl font-extrabold text-slate-900 sm:text-4xl">
                                ログイン不要。<br />だから、連絡が止まらない。
                            </h2>
                            <p className="text-slate-500 max-w-2xl mx-auto font-medium">
                                導入担当者が一番懸念する「保護者に使ってもらえるか？」という不安を払拭します。<br />
                                難しいIDやパスワード管理は一切不要です。
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                            <Card className="border-0 shadow-sm bg-white h-full hover:translate-y-1 transition-transform">
                                <CardContent className="p-8 flex flex-col items-center text-center space-y-4">
                                    <div className="p-4 bg-blue-50 text-blue-600 rounded-full mb-2">
                                        <Mail className="h-8 w-8" />
                                    </div>
                                    <h3 className="text-xl font-bold">マジックリンク機能</h3>
                                    <p className="text-slate-500 text-sm leading-relaxed">
                                        届いたメールのURLを開くだけで、自分と子供の回答画面へ直行。
                                        「パスワード忘れ」の問い合わせ対応から解放されます。
                                    </p>
                                </CardContent>
                            </Card>
                            <Card className="border-0 shadow-sm bg-white h-full hover:translate-y-1 transition-transform">
                                <CardContent className="p-8 flex flex-col items-center text-center space-y-4">
                                    <div className="p-4 bg-green-50 text-green-600 rounded-full mb-2">
                                        <Shield className="h-8 w-8" />
                                    </div>
                                    <h3 className="text-xl font-bold">LINE交換不要</h3>
                                    <p className="text-slate-500 text-sm leading-relaxed">
                                        連絡網のためだけに、保護者同士で個人のLINEを交換する必要はありません。
                                        プライバシーを守りながらチーム運営が可能です。
                                    </p>
                                </CardContent>
                            </Card>
                            <Card className="border-0 shadow-sm bg-white h-full hover:translate-y-1 transition-transform">
                                <CardContent className="p-8 flex flex-col items-center text-center space-y-4">
                                    <div className="p-4 bg-orange-50 text-orange-600 rounded-full mb-2">
                                        <WifiOff className="h-8 w-8" />
                                    </div>
                                    <h3 className="text-xl font-bold">オフライン対応</h3>
                                    <p className="text-slate-500 text-sm leading-relaxed">
                                        電波の悪いグラウンドや遠征先でも、
                                        直近の予定や連絡事項をキャッシュから確認できます。
                                    </p>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </section>

                {/* 3. 管理者メリット - Automation & Template */}
                <section className="w-full py-16 md:py-24 bg-white">
                    <div className="container px-4 md:px-6 mx-auto">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
                            <div className="space-y-8 order-2 lg:order-1">
                                <div className="inline-flex items-center rounded-lg bg-blue-100 px-3 py-1 text-sm font-medium text-blue-800">
                                    Automation & Efficiency
                                </div>
                                <h2 className="text-3xl font-extrabold text-slate-900 sm:text-4xl leading-tight">
                                    「まだですか？」の催促も、<br />
                                    テンプレートで配信も。<br />
                                    すべて自動で効率化。
                                </h2>
                                <p className="text-slate-500 text-lg">
                                    あなたの貴重な時間を、連絡業務ではなく、子供たちの指導や応援に使ってください。
                                </p>
                                <ul className="space-y-6 mt-4">
                                    <li className="flex items-start gap-4">
                                        <div className="bg-green-100 p-2 rounded-full text-green-600 mt-0.5"><BellRing className="h-5 w-5" /></div>
                                        <div>
                                            <span className="font-bold text-slate-800 block text-lg">未回答者への自動リマインド</span>
                                            <span className="text-slate-500">締切前になっても回答がない人だけを狙い撃ちで自動通知。個別の連絡は不要です。</span>
                                        </div>
                                    </li>
                                    <li className="flex items-start gap-4">
                                        <div className="bg-green-100 p-2 rounded-full text-green-600 mt-0.5"><BarChart3 className="h-5 w-5" /></div>
                                        <div>
                                            <span className="font-bold text-slate-800 block text-lg">リアルタイム集計</span>
                                            <span className="text-slate-500">「誰が来るか」「何人揃うか」がスマホひとつでひと目でわかります。</span>
                                        </div>
                                    </li>
                                    <li className="flex items-start gap-4">
                                        <div className="bg-green-100 p-2 rounded-full text-green-600 mt-0.5"><FileText className="h-5 w-5" /></div>
                                        <div>
                                            <span className="font-bold text-slate-800 block text-lg">強力なテンプレート機能</span>
                                            <span className="text-slate-500">毎回同じ内容を入力する必要はありません。雛形を選んで、即配信。</span>

                                            {/* テンプレート詳細カード */}
                                            <div className="grid grid-cols-2 gap-3 mt-4">
                                                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <CalendarClock className="h-4 w-4 text-blue-600" />
                                                        <span className="text-xs font-bold">イベント雛形</span>
                                                    </div>
                                                    <p className="text-[10px] text-slate-500">「毎週土曜の練習」など、曜日や時間を固定して雛形化。</p>
                                                </div>
                                                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <MapPin className="h-4 w-4 text-orange-500" />
                                                        <span className="text-xs font-bold">場所テンプレ</span>
                                                    </div>
                                                    <p className="text-[10px] text-slate-500">よく使うグラウンドや体育館の地図情報を保存。</p>
                                                </div>
                                                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <Copy className="h-4 w-4 text-green-600" />
                                                        <span className="text-xs font-bold">詳細定型文</span>
                                                    </div>
                                                    <p className="text-[10px] text-slate-500">「雨天決行」「持ち物リスト」などをワンタップで挿入。</p>
                                                </div>
                                                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <Bell className="h-4 w-4 text-red-500" />
                                                        <span className="text-xs font-bold">お知らせ雛形</span>
                                                    </div>
                                                    <p className="text-[10px] text-slate-500">急な「中止連絡」や「変更連絡」もテンプレートから。</p>
                                                </div>
                                            </div>
                                        </div>
                                    </li>
                                </ul>
                            </div>

                            {/* UI Mock: テンプレート選択画面風 */}
                            <div className="order-1 lg:order-2 bg-slate-50 rounded-[2.5rem] p-4 md:p-8 border border-slate-100 shadow-inner">
                                <div className="space-y-4">
                                    <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
                                        <div className="flex items-center justify-between border-b pb-3 mb-3">
                                            <h3 className="font-bold text-slate-700">イベント作成</h3>
                                            <Badge variant="outline" className="text-xs">テンプレート使用</Badge>
                                        </div>
                                        <div className="space-y-3">
                                            <div className="space-y-1">
                                                <label className="text-xs font-bold text-slate-400">雛形から読み込む</label>
                                                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center gap-3 cursor-pointer hover:bg-blue-100 transition-colors">
                                                    <CalendarClock className="h-5 w-5 text-blue-600" />
                                                    <span className="text-sm font-bold text-blue-700">通常練習（土曜日）</span>
                                                    <CheckCircle2 className="h-4 w-4 text-blue-600 ml-auto" />
                                                </div>
                                            </div>
                                            <div className="space-y-2 opacity-60">
                                                <div className="h-8 bg-slate-100 rounded-lg w-full"></div>
                                                <div className="h-20 bg-slate-100 rounded-lg w-full"></div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* 出欠集計風（既存） */}
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                                        <div className="bg-[#f0fdf4] p-3 rounded-lg text-center shadow-sm">
                                            <div className="text-2xl font-bold text-green-600">12</div>
                                            <div className="text-xs font-bold text-green-600">出席</div>
                                        </div>
                                        <div className="bg-[#fefce8] p-3 rounded-lg text-center shadow-sm">
                                            <div className="text-2xl font-bold text-yellow-600">2</div>
                                            <div className="text-xs font-bold text-yellow-600">遅刻</div>
                                        </div>
                                        <div className="bg-[#fef2f2] p-3 rounded-lg text-center shadow-sm">
                                            <div className="text-2xl font-bold text-red-500">1</div>
                                            <div className="text-xs font-bold text-red-500">欠席</div>
                                        </div>
                                        <div className="bg-[#f8fafc] p-3 rounded-lg text-center shadow-sm">
                                            <div className="text-2xl font-bold text-slate-500">5</div>
                                            <div className="text-xs font-bold text-slate-500">未回答</div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 4. 拡張機能 - Scalability */}
                <section className="w-full py-16 md:py-24 bg-slate-900 text-white">
                    <div className="container px-4 md:px-6 mx-auto">
                        <div className="text-center mb-16 space-y-4">
                            <h2 className="text-3xl font-extrabold sm:text-4xl">
                                アカウントを作れば、もっと便利に。<br />
                                家族の予定も、チームの歴史もこれひとつ。
                            </h2>
                            <p className="text-slate-400 max-w-2xl mx-auto">
                                ログイン不要でも使えますが、アカウント登録（無料）することで<br className="hidden sm:block" />
                                さらなる便利機能が解放されます。
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                            <div className="bg-slate-800 p-8 rounded-3xl border border-slate-700 hover:border-blue-500/50 transition-colors">
                                <Users className="h-10 w-10 text-blue-400 mb-6" />
                                <h3 className="text-xl font-bold mb-3">家族で共有</h3>
                                <p className="text-slate-400 text-sm leading-relaxed">
                                    パパとママのアカウントを連携。どちらのスマホからでも子供の予定を確認・回答できます。
                                </p>
                            </div>
                            <div className="bg-slate-800 p-8 rounded-3xl border border-slate-700 hover:border-blue-500/50 transition-colors">
                                <Calendar className="h-10 w-10 text-blue-400 mb-6" />
                                <h3 className="text-xl font-bold mb-3">カレンダー連携</h3>
                                <p className="text-slate-400 text-sm leading-relaxed">
                                    チームの予定を、普段使っているGoogleカレンダーやiPhoneカレンダーに自動同期。
                                </p>
                            </div>
                            <div className="bg-slate-800 p-8 rounded-3xl border border-slate-700 hover:border-blue-500/50 transition-colors">
                                <Smartphone className="h-10 w-10 text-blue-400 mb-6" />
                                <h3 className="text-xl font-bold mb-3">PWAプッシュ通知</h3>
                                <p className="text-slate-400 text-sm leading-relaxed">
                                    よく使う方はホーム画面に追加。アプリのような使い勝手で、大切なお知らせを最速で受け取れます。
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 5. 組織管理 - Organization */}
                <section className="w-full py-16 md:py-24 bg-white">
                    <div className="container px-4 md:px-6 mx-auto">
                        <div className="text-center mb-16 space-y-4">
                            <h2 className="text-3xl font-extrabold text-slate-900 sm:text-4xl">
                                少年団から大規模クラブまで。<br />
                                複雑な組織も、シンプルに整理。
                            </h2>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                            <Card className="border-0 shadow-soft bg-slate-50 hover:bg-white hover:shadow-md transition-all">
                                <CardContent className="p-6 flex items-start gap-4">
                                    <div className="bg-indigo-100 p-3 rounded-xl text-indigo-600 mt-1 shrink-0"><Users className="h-6 w-6" /></div>
                                    <div>
                                        <h3 className="font-bold text-lg text-slate-800">多層グループ管理</h3>
                                        <p className="text-sm text-slate-500 mt-2 leading-relaxed">
                                            「高学年」「投手陣」「イベント係」など、タグ付け感覚で柔軟にグループ化。対象者を絞った連絡も簡単です。
                                        </p>
                                    </div>
                                </CardContent>
                            </Card>
                            <Card className="border-0 shadow-soft bg-slate-50 hover:bg-white hover:shadow-md transition-all">
                                <CardContent className="p-6 flex items-start gap-4">
                                    <div className="bg-indigo-100 p-3 rounded-xl text-indigo-600 mt-1 shrink-0"><QrCode className="h-6 w-6" /></div>
                                    <div>
                                        <h3 className="font-bold text-lg text-slate-800">スマートなメンバー追加</h3>
                                        <p className="text-sm text-slate-500 mt-2 leading-relaxed">
                                            QRコードを読み取るだけで連携完了。CSVインポートで年度初めの大量登録も一瞬です。
                                        </p>
                                    </div>
                                </CardContent>
                            </Card>
                            <Card className="border-0 shadow-soft bg-slate-50 hover:bg-white hover:shadow-md transition-all">
                                <CardContent className="p-6 flex items-start gap-4">
                                    <div className="bg-indigo-100 p-3 rounded-xl text-indigo-600 mt-1 shrink-0"><Lock className="h-6 w-6" /></div>
                                    <div>
                                        <h3 className="font-bold text-lg text-slate-800">権限設定</h3>
                                        <p className="text-sm text-slate-500 mt-2 leading-relaxed">
                                            「監督（全権限）」「コーチ（出欠確認のみ）」「当番（連絡配信のみ）」など、役割に応じた権限委譲が可能です。
                                        </p>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </section>

                {/* 6. 分析・データ - Analytics */}
                <section className="w-full py-16 md:py-24 bg-slate-50 border-y border-slate-200">
                    <div className="container px-4 md:px-6 mx-auto flex flex-col md:flex-row items-center gap-12">
                        <div className="flex-1 space-y-6">
                            <h2 className="text-3xl font-extrabold text-slate-900 sm:text-4xl">
                                出席率の推移で、<br />チームの「今」を知る。
                            </h2>
                            <p className="text-slate-500 text-lg leading-relaxed">
                                データを活用したチーム運営という新しい価値を提案。<br />
                                過去の出席率をグラフ化し、参加率の低下を早期に察知することで、メンバーのモチベーション管理に役立てられます。
                            </p>
                            <div className="space-y-2">
                                <div className="flex items-center gap-2 text-slate-700 font-bold">
                                    <TrendingUp className="h-5 w-5 text-blue-600" />
                                    <span>統計グラフによる可視化</span>
                                </div>
                                <div className="flex items-center gap-2 text-slate-700 font-bold">
                                    <PieIcon className="h-5 w-5 text-green-600" />
                                    <span>イベント種別ごとの分析</span>
                                </div>
                            </div>
                        </div>

                        {/* UI Mock: チーム統計画面風 */}
                        <div className="flex-1 w-full max-w-2xl bg-white p-6 rounded-3xl shadow-soft border border-slate-100 space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {/* 出席率推移 */}
                                <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                                    <div className="flex items-center gap-2 mb-4">
                                        <TrendingUp className="h-4 w-4 text-blue-600" />
                                        <span className="text-sm font-bold text-slate-800">出席率の推移</span>
                                    </div>
                                    <div className="h-40 w-full relative flex items-end justify-between px-2 pb-4">
                                        <div className="absolute bottom-4 left-0 right-0 h-[1px] bg-slate-200"></div>
                                        <div className="absolute top-0 left-0 right-0 h-[1px] bg-slate-100 border-t border-dashed border-slate-200"></div>
                                        <svg className="absolute inset-0 w-full h-full pb-4" preserveAspectRatio="none" viewBox="0 0 300 100">
                                            <path
                                                d="M10,80 C50,90 100,100 150,60 S200,20 250,90 L290,90"
                                                fill="none"
                                                stroke="#2563eb"
                                                strokeWidth="3"
                                                strokeLinecap="round"
                                            />
                                            <circle cx="10" cy="80" r="3" fill="#2563eb" />
                                            <circle cx="150" cy="60" r="3" fill="#2563eb" />
                                            <circle cx="205" cy="45" r="3" fill="#2563eb" />
                                            <circle cx="250" cy="90" r="3" fill="#2563eb" />
                                            <circle cx="290" cy="90" r="3" fill="#2563eb" />
                                        </svg>
                                        <div className="text-[10px] text-slate-400 absolute bottom-0 left-2">1/3</div>
                                        <div className="text-[10px] text-slate-400 absolute bottom-0 left-1/2">1/9</div>
                                        <div className="text-[10px] text-slate-400 absolute bottom-0 right-2">1/10</div>
                                    </div>
                                </div>

                                {/* 活動内容 */}
                                <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100 flex flex-col items-center justify-center">
                                    <div className="flex items-center gap-2 mb-4 self-start">
                                        <PieIcon className="h-4 w-4 text-green-600" />
                                        <span className="text-sm font-bold text-slate-800">活動内容</span>
                                    </div>
                                    <div className="w-32 h-32 rounded-full relative" style={{
                                        background: `conic-gradient(
                                            #2563eb 0deg 280deg, 
                                            #10b981 280deg 360deg
                                        )`
                                    }}>
                                        <div className="absolute inset-4 bg-white rounded-full"></div>
                                    </div>
                                    <div className="flex gap-4 mt-4 text-[10px] font-bold">
                                        <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-blue-600"></div>練習</div>
                                        <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-green-500"></div>その他</div>
                                    </div>
                                </div>
                            </div>

                            {/* 出席数ランキング */}
                            <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                                <div className="flex items-center gap-2 mb-4">
                                    <Users className="h-4 w-4 text-orange-500" />
                                    <span className="text-sm font-bold text-slate-800">出席数ランキング (TOP 5)</span>
                                </div>
                                <div className="space-y-3">
                                    {[
                                        { name: "安部 伸一", width: "95%" },
                                        { name: "Test User", width: "70%" },
                                        { name: "Sample A", width: "40%" },
                                    ].map((item, i) => (
                                        <div key={i} className="flex items-center text-xs gap-2">
                                            <div className="w-20 text-right font-bold text-slate-600 truncate">{item.name}</div>
                                            <div className="flex-1 bg-slate-100 rounded-r-full h-3">
                                                <div className="h-full bg-blue-700 rounded-r-full" style={{ width: item.width }}></div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 7. 導入事例・ユースケース */}
                <section className="w-full py-16 md:py-24 bg-white">
                    <div className="container px-4 md:px-6 mx-auto">
                        <div className="text-center mb-16">
                            <h2 className="text-3xl font-extrabold text-slate-900 sm:text-4xl">
                                あらゆるチーム運営の<br />課題を解決します。
                            </h2>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                            {[
                                {
                                    title: "スポーツ少年団・部活動",
                                    icon: <CheckSquare className="h-6 w-6 text-white" />,
                                    color: "bg-blue-600",
                                    problem: "保護者のITリテラシーに差がある。",
                                    solution: "ログイン不要機能で、おじいちゃん・おばあちゃんでも回答可能に。"
                                },
                                {
                                    title: "吹奏楽団・社会人サークル",
                                    icon: <Users className="h-6 w-6 text-white" />,
                                    color: "bg-orange-500",
                                    problem: "パートごとの練習連絡が面倒。",
                                    solution: "多層グループ機能で、全体連絡とパート連絡を使い分け。"
                                },
                                {
                                    title: "PTA・自治会",
                                    icon: <Shield className="h-6 w-6 text-white" />,
                                    color: "bg-green-600",
                                    problem: "個人の連絡先（LINE）を教えたくない人がいる。",
                                    solution: "メールアドレスだけで運用可能。プライバシーを守ります。"
                                }
                            ].map((item, i) => (
                                <Card key={i} className="border-0 shadow-soft bg-slate-50 h-full hover:-translate-y-1 transition-transform duration-300">
                                    <CardHeader>
                                        <div className={`w-12 h-12 rounded-xl ${item.color} flex items-center justify-center shadow-md mb-4`}>
                                            {item.icon}
                                        </div>
                                        <CardTitle className="text-lg font-bold text-slate-800">{item.title}</CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <div>
                                            <div className="text-xs font-bold text-red-500 mb-1">課題</div>
                                            <p className="text-sm text-slate-600">{item.problem}</p>
                                        </div>
                                        <div className="border-t border-slate-200 pt-3">
                                            <div className="text-xs font-bold text-blue-600 mb-1">解決</div>
                                            <p className="text-sm text-slate-800 font-bold">{item.solution}</p>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </div>
                </section>

                {/* 8. クロージング (CTA) */}
                <section className="w-full py-20 bg-blue-600 text-white text-center">
                    <div className="container px-4 md:px-6 mx-auto">
                        <div className="max-w-3xl mx-auto space-y-8">
                            <h2 className="text-3xl font-extrabold sm:text-4xl md:text-5xl">
                                チーム運営の「面倒」を、<br />今日から「快適」に。
                            </h2>
                            <p className="text-blue-100 text-lg md:text-xl font-medium">
                                まずは無料でチームを作成してみましょう。<br />
                                メールアドレスがあれば、1分で始められます。
                            </p>
                            <div className="pt-4">
                                {/* フッターCTAもダイアログ起動に変更 */}
                                <Dialog>
                                    <DialogTrigger asChild>
                                        <Button size="lg" className="h-16 px-10 rounded-full font-bold text-xl bg-white text-blue-600 hover:bg-blue-50 shadow-2xl transition-transform hover:scale-105">
                                            はじめる <ArrowRight className="ml-2 h-5 w-5" />
                                        </Button>
                                    </DialogTrigger>
                                    <StartDialogContent />
                                </Dialog>
                            </div>
                            <p className="text-sm text-blue-200 mt-4">
                                ※ クレジットカード登録は不要です
                            </p>
                        </div>
                    </div>
                </section>
            </main>

            <footer className="py-8 w-full bg-slate-900 text-slate-400 border-t border-slate-800">
                <div className="container mx-auto px-4 md:px-6 flex flex-col md:flex-row justify-between items-center gap-6">
                    <div className="flex items-center gap-2 font-bold text-xl text-white">
                        <CheckSquare className="h-6 w-6" />
                        <span>Attendance</span>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-4 sm:gap-8 text-sm">
                        <Link className="hover:text-white transition-colors" href="/terms">利用規約</Link>
                        <Link className="hover:text-white transition-colors" href="/privacy">プライバシーポリシー</Link>
                        <Link className="hover:text-white transition-colors" href="/login">ログイン</Link>
                    </div>
                    <p className="text-xs text-slate-500">© 2024 Attendance App. All rights reserved.</p>
                </div>
            </footer>
        </div>
    );
}