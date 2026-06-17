import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle, AlertTriangle } from "lucide-react";
import { ATTENDANCE_LABELS, ATTENDANCE_COLORS } from "@/lib/constants";
import { cn } from "@/lib/utils";

type StatusBadgeProps = {
    /** 出欠ステータス（ATTENDANCE_STATUS の値） */
    status: string;
    /** 未回答時に既読/未読のどちらを表示するか */
    isRead?: boolean;
    className?: string;
};

/**
 * 出欠ステータスのバッジ表示。
 * 出席/欠席/遅刻/早退は固定色（{@link ATTENDANCE_COLORS}）で、
 * 未回答時は既読/未読のフォールバック表示を行う。
 * 認証側・公開側の一覧で共通利用する。
 */
export function StatusBadge({ status, isRead = false, className }: StatusBadgeProps) {
    const color = ATTENDANCE_COLORS[status];

    if (color) {
        return (
            <Badge
                className={className}
                style={{ backgroundColor: color.bg, color: color.text }}
            >
                {ATTENDANCE_LABELS[status]}
            </Badge>
        );
    }

    // 未回答（色定義なし）: 既読状態で出し分け
    if (isRead) {
        return (
            <Badge variant="outline" className={cn("text-green-600 border-green-200 bg-green-50 gap-1", className)}>
                <CheckCircle2 className="h-3 w-3" /> 既読
            </Badge>
        );
    }
    return (
        <Badge variant="outline" className={cn("text-slate-400 border-slate-200 bg-white gap-1", className)}>
            <XCircle className="h-3 w-3" /> 未読
        </Badge>
    );
}

/** 回答期限を過ぎた更新であることを示すバッジ */
export function LateResponseBadge({ className }: { className?: string }) {
    return (
        <Badge
            variant="outline"
            className={cn("text-[9px] text-red-500 border-red-200 bg-red-50 gap-1 px-1 py-0 h-4", className)}
        >
            <AlertTriangle className="h-2.5 w-2.5" /> 期限後
        </Badge>
    );
}
