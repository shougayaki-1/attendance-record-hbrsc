import SwiftUI

/// 出欠ステータスのラベルと色（Web の ATTENDANCE_LABELS / ATTENDANCE_COLORS と同値）。
/// 出欠バッジを各画面で重複定義しないよう 1 箇所へ集約する。
extension AttendanceStatus {
    var color: Color {
        switch self {
        case .present: .green
        case .absent: .red
        case .late: .orange
        case .earlyLeave: .yellow
        case .undecided: .gray
        }
    }
}

/// 出欠ステータスのバッジ表示。
struct AttendanceBadge: View {
    let status: AttendanceStatus

    var body: some View {
        Text(status.label)
            .font(.caption2).bold()
            .padding(.horizontal, 8).padding(.vertical, 3)
            .background(status.color.opacity(0.18), in: Capsule())
            .foregroundStyle(status.color)
    }
}
