import SwiftUI
import AuthenticationServices

struct LoginView: View {
    @EnvironmentObject private var auth: AuthViewModel
    @State private var email = ""
    @State private var password = ""
    @State private var isCreatingAccount = false
    @State private var showingReset = false

    var body: some View {
        ZStack {
            LinearGradient(colors: [.blue.opacity(0.25), .green.opacity(0.2), .clear],
                           startPoint: .topLeading, endPoint: .bottomTrailing).ignoresSafeArea()
            ScrollView {
                VStack(spacing: 22) {
                    Spacer(minLength: 42)
                    VStack(spacing: 6) {
                        Image(systemName: "checkmark.seal.fill")
                            .font(.system(size: 44)).foregroundStyle(.tint).padding(20)
                            .glassEffect(in: .circle)
                        Text("Attendance").font(.largeTitle.bold())
                        Text(isCreatingAccount ? "アカウントを作成" : "出欠確認").foregroundStyle(.secondary)
                    }
                    VStack(spacing: 12) {
                        TextField("メールアドレス", text: $email)
                            .textInputAutocapitalization(.never).keyboardType(.emailAddress)
                            .textContentType(.username)
                        Divider()
                        SecureField("パスワード（6文字以上）", text: $password)
                            .textContentType(isCreatingAccount ? .newPassword : .password)
                    }
                    .padding().glassEffect(in: .rect(cornerRadius: 20))

                    VStack(spacing: 12) {
                        Button {
                            Task {
                                if isCreatingAccount { await auth.signUp(email: email, password: password) }
                                else { await auth.signIn(email: email, password: password) }
                            }
                        } label: {
                            Text(isCreatingAccount ? "登録する" : "ログイン").frame(maxWidth: .infinity)
                        }
                        .buttonStyle(.glassProminent)
                        .disabled(!email.contains("@") || password.count < 6)

                        Button(isCreatingAccount ? "ログインに戻る" : "初めての方はこちら") {
                            isCreatingAccount.toggle()
                        }.buttonStyle(.glass)

                        if !isCreatingAccount {
                            Button("パスワードを忘れた方") { showingReset = true }.font(.footnote)
                            Button { Task { await auth.signInWithGoogle() } } label: {
                                Label("Google でログイン", systemImage: "globe").frame(maxWidth: .infinity)
                            }.buttonStyle(.glass)
                            SignInWithAppleButton(.signIn) { auth.configureAppleRequest($0) } onCompletion: {
                                result in Task { await auth.handleAppleCompletion(result) }
                            }
                            .signInWithAppleButtonStyle(.black).frame(height: 48).clipShape(.capsule)
                        }
                    }
                    if let error = auth.errorMessage {
                        Text(error).font(.caption).foregroundStyle(.red).multilineTextAlignment(.center)
                    }
                    if let message = auth.message {
                        Text(message).font(.caption).foregroundStyle(.green).multilineTextAlignment(.center)
                    }
                }.padding(24)
            }
        }
        .sheet(isPresented: $showingReset) { PasswordResetRequestView(email: email) }
    }
}

private struct PasswordResetRequestView: View {
    @EnvironmentObject private var auth: AuthViewModel
    @Environment(\.dismiss) private var dismiss
    @State var email: String

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("メールアドレス", text: $email)
                        .keyboardType(.emailAddress).textInputAutocapitalization(.never)
                    Button("再設定メールを送信") { Task { await auth.sendPasswordReset(email: email) } }
                        .disabled(!email.contains("@"))
                } footer: { Text("届いたメールのリンクをこの端末で開いてください。") }
                if let message = auth.message { Text(message).foregroundStyle(.green) }
                if let error = auth.errorMessage { Text(error).foregroundStyle(.red) }
            }
            .navigationTitle("パスワード再設定")
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("閉じる") { dismiss() } } }
        }
    }
}

struct PasswordRecoveryView: View {
    @EnvironmentObject private var auth: AuthViewModel
    @State private var password = ""
    @State private var confirmation = ""

    var body: some View {
        NavigationStack {
            Form {
                Section("新しいパスワード") {
                    SecureField("6文字以上", text: $password).textContentType(.newPassword)
                    SecureField("確認", text: $confirmation).textContentType(.newPassword)
                }
                Button("パスワードを更新") {
                    Task { _ = await auth.updatePassword(password) }
                }
                .disabled(password.count < 6 || password != confirmation)
                if let error = auth.errorMessage { Text(error).foregroundStyle(.red) }
            }.navigationTitle("パスワードを再設定")
        }
    }
}
