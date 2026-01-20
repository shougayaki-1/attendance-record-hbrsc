"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function IosPwaLinkHandler() {
    const router = useRouter();

    useEffect(() => {
        // ブラウザ環境かつiOSかつPWAモード(standalone)かどうか判定
        if (typeof window === "undefined") return;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone;

        // iOSのPWAモードでなければ何もしない
        if (!isIos || !isStandalone) return;

        const handleClick = (e: MouseEvent) => {
            // クリックされた要素がリンク(aタグ)か、その子要素かを確認
            const target = (e.target as HTMLElement).closest('a');

            // リンクでない、またはhrefがない場合は無視
            if (!target || !target.href) return;

            // 以下の場合はNext.jsの制御外（ブラウザに任せる）
            // 1. target="_blank" (別タブ)
            // 2. 外部サイトへのリンク (httpから始まらない、またはドメインが異なる)
            // 3. ダウンロードリンク
            if (
                target.target === '_blank' ||
                !target.href.startsWith(window.location.origin) ||
                target.hasAttribute('download')
            ) {
                return;
            }

            // ここまで来たらアプリ内遷移とみなす
            e.preventDefault(); // ブラウザのデフォルト挙動（Safariを開く）をキャンセル
            router.push(target.href); // Next.jsのルーターで遷移
        };

        // イベントリスナーを登録 (capture: true で他のイベントより先に捕捉)
        document.addEventListener('click', handleClick, { capture: true });

        return () => {
            document.removeEventListener('click', handleClick, { capture: true });
        };
    }, [router]);

    return null; // UIは描画しない
}