"use client";

import type { ConfirmedRosterYearProjection, OrdinaryRosterPresentation } from "@/lib/attendance-next/roster-display";

/** Present data already projected by an upstream, established product data boundary.
 * Intentionally no data fetching, mutation or navigation into a different service. */
export function NextRosterPage({ page, onLoadMore, loading, failed }: {
    page: OrdinaryRosterPresentation;
    onLoadMore?: (cursor: string) => void;
    loading?: boolean;
    failed?: boolean;
}) {
    if (page.state==="not-connected") return <p role="status" className="p-4 text-sm text-muted-foreground">新しい名簿データは未接続です。</p>;
    if (page.state==="unconfirmed") return <p role="status" className="p-4 text-sm text-muted-foreground">名簿の取得結果を確認できません。</p>;
    return <section aria-label="名簿" className="space-y-3">
        <p className="text-sm text-muted-foreground" role="status">{page.date}時点・取得済み{page.pageSize}名中{page.rows.length}名を表示</p>
        {page.rows.length===0 ? <p className="text-sm">{page.hasMore ? "取得済みの範囲に表示対象はありません。" : "まだメンバーがいません。"}</p> :
            <ul className="divide-y border-y">
                {page.rows.map(row=><li key={row.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                    <div className="min-w-0"><p className="font-medium break-words">{row.name}</p>
                        {row.gradeLabel && <p className="text-muted-foreground">{row.gradeLabel}</p>}</div>
                    <div className="flex flex-wrap gap-1">
                        {row.groups.map((name,index)=><span key={index} className="rounded border px-2 py-0.5">{name}</span>)}
                        {row.unnamedGroups>0 && <span className="text-muted-foreground">名称未取得 {row.unnamedGroups}件</span>}
                    </div>
                </li>)}
            </ul>}
        {page.hasMore && <div className="flex flex-wrap items-center gap-2 text-sm">
            {failed ? <p role="alert">名簿の続きを確認できませんでした。取得済みの範囲を表示しています。</p> :
                <p role="status" className="text-muted-foreground">続きがあります。全件取得済みではありません。</p>}
            {onLoadMore && page.nextCursor!==null && <button type="button" disabled={loading} className="min-h-11 rounded border px-3 py-2" onClick={()=>onLoadMore(page.nextCursor!)}>
                {loading ? "読み込み中…" : failed ? "再試行" : "次を表示"}
            </button>}
        </div>}
    </section>;
}

export function NextRosterYearSummary({ projection }: { projection:ConfirmedRosterYearProjection }) {
    if(projection.state!=="ready") return <p role="status" className="text-sm text-muted-foreground">{projection.reason}</p>;
    return <section aria-label="年度比較" className="space-y-3">
        <h2 className="font-medium">{projection.currentDate} → {projection.nextDate}</h2>
        <p className="text-sm">取得済み名簿 {projection.currentCount}名 → {projection.nextCount}名</p>
        <p className="text-sm text-muted-foreground">後の日付で追加 {projection.joined.length}名・前の日付のみ {projection.left.length}名。正式な入退団または卒業の確定を示すものではありません。</p>
        <ul className="divide-y">
            {projection.retained.map(row=><li key={row.id} className="flex justify-between gap-3 py-2 text-sm">
                <span>{row.name}</span><span className="shrink-0">{row.before} → {row.after}</span>
            </li>)}
        </ul>
    </section>;
}
