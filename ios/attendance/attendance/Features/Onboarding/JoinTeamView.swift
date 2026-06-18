import SwiftUI
import Combine
import Supabase

@MainActor
final class JoinTeamViewModel: ObservableObject {
    @Published var code = ""
    @Published var pin = ""
    @Published var isSubmitting = false
    @Published var errorMessage: String?
    @Published var successMessage: String?

    var canSubmit: Bool {
        !code.trimmingCharacters(in: .whitespaces).isEmpty
            && !pin.trimmingCharacters(in: .whitespaces).isEmpty
    }

    /// コード+PIN で子供メンバーを連携（SECURITY DEFINER RPC）。
    func submit() async -> Bool {
        isSubmitting = true
        defer { isSubmitting = false }
        errorMessage = nil
        do {
            let result: RPCResult = try await supabase
                .rpc("claim_member_by_code", params: ["p_code": code, "p_pin": pin])
                .execute()
                .value
            if result.success {
                successMessage = result.message ?? "連携しました"
                return true
            } else {
                errorMessage = result.message ?? "連携に失敗しました"
                return false
            }
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }
}

struct JoinTeamView: View {
    @StateObject private var vm = JoinTeamViewModel()
    @Environment(\.dismiss) private var dismiss
    @State private var showingScanner = false
    /// 連携成功時に呼ばれる（一覧の再読込など）。
    var onLinked: () -> Void

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    HStack {
                        TextField("連携コード", text: $vm.code)
                            .textInputAutocapitalization(.characters)
                            .autocorrectionDisabled()
                        Button {
                            showingScanner = true
                        } label: {
                            Image(systemName: "qrcode.viewfinder")
                        }
                        .buttonStyle(.borderless)
                        .accessibilityLabel("QR を読み取る")
                    }
                    TextField("PIN", text: $vm.pin)
                        .keyboardType(.numberPad)
                } header: {
                    Text("チーム・お子様の連携")
                } footer: {
                    Text("チーム管理者から共有された連携コードと PIN を入力してください。QR コードからコードを読み取ることもできます。")
                }

                if let error = vm.errorMessage {
                    Text(error).foregroundStyle(.red).font(.callout)
                }
            }
            .navigationTitle("連携する")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("閉じる") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("連携") {
                        Task {
                            if await vm.submit() {
                                onLinked()
                                dismiss()
                            }
                        }
                    }
                    .disabled(!vm.canSubmit || vm.isSubmitting)
                }
            }
            .sheet(isPresented: $showingScanner) {
                QRScannerSheet { code in vm.code = code.uppercased() }
            }
        }
    }
}
