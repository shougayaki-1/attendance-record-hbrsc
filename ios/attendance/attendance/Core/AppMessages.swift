import Foundation

/// CRUD 操作の成功/失敗トースト・確認文言を 1 箇所へ集約（Web の messages.ts TOAST/VALIDATION 相当）。
/// 文言の表記揺れを防ぎ、画面間で再利用する。
enum AppMessages {
    // 成功
    static let created = "作成しました"
    static let updated = "保存しました"
    static let deleted = "削除しました"
    static let archived = "アーカイブしました"
    static let restored = "復元しました"
    static let synced = "同期しました"

    // 失敗（操作名を差し込む）
    static func failed(_ action: String) -> String { "\(action)に失敗しました" }

    // バリデーション
    static let nameRequired = "名前を入力してください"
    static let invalidEmail = "有効なメールアドレスを入力してください"

    // 確認
    static func confirmDelete(_ name: String) -> String { "「\(name)」を削除しますか？この操作は取り消せません。" }
    static func confirmArchive(_ name: String) -> String { "「\(name)」をアーカイブしますか？" }
}
