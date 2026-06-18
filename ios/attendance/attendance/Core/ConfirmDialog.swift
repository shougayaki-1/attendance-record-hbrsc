import SwiftUI

/// 破壊的操作の確認ダイアログ（Web の useConfirm 相当）。
/// `@State private var confirm: ConfirmAction?` を用意し、`.confirmDialog($confirm)` を付与、
/// ボタン側で `confirm = ConfirmAction(...)` を代入するだけで確認フローを再利用できる。
struct ConfirmAction: Identifiable {
    let id = UUID()
    let title: String
    var message: String? = nil
    var buttonTitle: String = "実行する"
    var role: ButtonRole? = .destructive
    let action: () -> Void
}

extension View {
    func confirmDialog(_ item: Binding<ConfirmAction?>) -> some View {
        confirmationDialog(
            item.wrappedValue?.title ?? "",
            isPresented: Binding(
                get: { item.wrappedValue != nil },
                set: { if !$0 { item.wrappedValue = nil } }
            ),
            titleVisibility: .visible,
            presenting: item.wrappedValue
        ) { action in
            Button(action.buttonTitle, role: action.role) { action.action() }
            Button("キャンセル", role: .cancel) {}
        } message: { action in
            if let m = action.message { Text(m) }
        }
    }
}
