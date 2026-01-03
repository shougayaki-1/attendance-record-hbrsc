"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CheckSquare, CalendarCheck, Users, BellRing, QrCode } from "lucide-react";

export function LandingPage() {
    return (
        <div className="flex flex-col min-h-screen bg-[#F8F9FA] text-slate-800 font-sans">
            {/* Header */}
            <header className="sticky top-0 z-50 w-full border-b bg-white/80 backdrop-blur-md">
                <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-6">
                    <div className="flex items-center gap-2 font-bold text-xl text-blue-700">
                        <CheckSquare className="h-6 w-6" />
                        <span>出欠確認アプリ (Attendance)</span>
                    </div>
                    <nav className="flex gap-4 sm:gap-6">
                        <Link className="text-sm font-medium hover:text-blue-600 flex items-center" href="/terms">利用規約</Link>
                        <Link className="text-sm font-medium hover:text-blue-600 flex items-center" href="/privacy">プライバシーポリシー</Link>
                    </nav>
                </div>
            </header>

            <main className="flex-1">
                {/* Hero Section */}
                <section className="w-full py-12 md:py-24 lg:py-32 bg-white text-center">
                    <div className="container px-4 md:px-6 mx-auto">
                        <div className="flex flex-col items-center space-y-4">
                            <div className="space-y-2">
                                <h1 className="text-3xl font-extrabold tracking-tighter sm:text-4xl md:text-5xl lg:text-6xl text-slate-900">
                                    チーム運営を<br className="md:hidden" />もっとスマートに
                                </h1>
                                <p className="mx-auto max-w-[700px] text-slate-500 md:text-xl">
                                    スポーツ少年団、部活動、サークルのための<br className="hidden md:inline" />
                                    連絡網・出欠管理プラットフォーム。
                                </p>
                            </div>
                            <div className="space-x-4 pt-4">
                                <Button asChild className="h-12 px-8 rounded-xl font-bold text-lg shadow-lg bg-blue-600 hover:bg-blue-700">
                                    <Link href="/login">ログイン / 新規登録</Link>
                                </Button>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Features */}
                <section className="w-full py-12 md:py-24 lg:py-32 bg-slate-50">
                    <div className="container px-4 md:px-6 mx-auto">
                        <h2 className="text-2xl font-bold text-center mb-12 text-slate-800">主な機能</h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                            <div className="flex flex-col items-center text-center p-6 bg-white rounded-2xl shadow-sm">
                                <div className="p-3 bg-blue-50 text-blue-600 rounded-xl mb-4"><CalendarCheck className="h-8 w-8" /></div>
                                <h3 className="text-lg font-bold mb-2">出欠確認</h3>
                                <p className="text-sm text-slate-500">イベントを作成するだけでメンバーに通知。◯✕で簡単に回答を集計できます。</p>
                            </div>
                            <div className="flex flex-col items-center text-center p-6 bg-white rounded-2xl shadow-sm">
                                <div className="p-3 bg-blue-50 text-blue-600 rounded-xl mb-4"><Users className="h-8 w-8" /></div>
                                <h3 className="text-lg font-bold mb-2">メンバー管理</h3>
                                <p className="text-sm text-slate-500">学年ごとの更新やグループ分けも簡単。CSVでの一括管理にも対応しています。</p>
                            </div>
                            <div className="flex flex-col items-center text-center p-6 bg-white rounded-2xl shadow-sm">
                                <div className="p-3 bg-blue-50 text-blue-600 rounded-xl mb-4"><BellRing className="h-8 w-8" /></div>
                                <h3 className="text-lg font-bold mb-2">通知機能</h3>
                                <p className="text-sm text-slate-500">大事なお知らせはメールやプッシュ通知でお届け。連絡の埋もれを防ぎます。</p>
                            </div>
                            <div className="flex flex-col items-center text-center p-6 bg-white rounded-2xl shadow-sm">
                                <div className="p-3 bg-blue-50 text-blue-600 rounded-xl mb-4"><QrCode className="h-8 w-8" /></div>
                                <h3 className="text-lg font-bold mb-2">かんたん連携</h3>
                                <p className="text-sm text-slate-500">QRコードを読み込むだけで保護者の連携が完了。面倒な登録作業は不要です。</p>
                            </div>
                        </div>
                    </div>
                </section>
            </main>

            <footer className="py-6 w-full shrink-0 items-center px-4 md:px-6 border-t bg-white">
                <div className="container mx-auto flex flex-col sm:flex-row justify-between items-center gap-4">
                    <p className="text-xs text-slate-500">© 2024 Attendance App. All rights reserved.</p>
                    <nav className="flex gap-4 sm:gap-6">
                        <Link className="text-xs hover:underline underline-offset-4 text-slate-500" href="/terms">利用規約</Link>
                        <Link className="text-xs hover:underline underline-offset-4 text-slate-500" href="/privacy">プライバシーポリシー</Link>
                    </nav>
                </div>
            </footer>
        </div>
    );
}