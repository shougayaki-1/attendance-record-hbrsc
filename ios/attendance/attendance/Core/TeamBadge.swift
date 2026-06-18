import SwiftUI

/// 組織(チーム)を視覚的に識別するためのカラー導出とバッジ。
/// team.id から安定的に色を決めるのでスキーマ変更は不要。
enum TeamPalette {
    static let colors: [Color] = [
        .blue, .green, .orange, .purple, .pink, .teal, .indigo, .red, .brown, .cyan,
    ]
    static func color(for id: UUID) -> Color {
        let hash = id.uuidString.unicodeScalars.reduce(0) { $0 &+ Int($1.value) }
        return colors[abs(hash) % colors.count]
    }
}

/// リスト行などに付ける小さな組織バッジ（カラードット＋名称）。
struct TeamBadge: View {
    let id: UUID
    let name: String

    var body: some View {
        HStack(spacing: 5) {
            Circle().fill(TeamPalette.color(for: id)).frame(width: 7, height: 7)
            Text(name).font(.caption2).foregroundStyle(.secondary).lineLimit(1)
        }
    }
}

/// 「いま操作中の組織」を強調表示するヘッダーチップ（管理コンテキスト用）。
struct TeamContextChip: View {
    let id: UUID
    let name: String

    var body: some View {
        HStack(spacing: 8) {
            Circle().fill(TeamPalette.color(for: id)).frame(width: 10, height: 10)
            Text(name).font(.subheadline.weight(.semibold))
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 6)
        .glassEffect(in: .capsule)
    }
}
