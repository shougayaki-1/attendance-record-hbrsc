import SwiftUI
import AuthenticationServices

struct LoginView: View {
    @EnvironmentObject private var auth: AuthViewModel
    @State private var email = ""
    @State private var password = ""

    var body: some View {
        ZStack {
            // 背景グラデーション（ガラスの透過が映えるように）
            LinearGradient(
                colors: [.blue.opacity(0.25), .green.opacity(0.2), .clear],
                startPoint: .topLeading, endPoint: .bottomTrailing
            )
            .ignoresSafeArea()

            VStack(spacing: 24) {
                Spacer()

                VStack(spacing: 6) {
                    Image(systemName: "checkmark.seal.fill")
                        .font(.system(size: 44))
                        .foregroundStyle(.tint)
                        .padding(20)
                        .glassEffect(in: .circle)
                    Text("Attendance").font(.largeTitle.bold())
                    Text("出欠確認").foregroundStyle(.secondary)
                }

                // 入力フィールドをガラスカードにまとめる
                VStack(spacing: 12) {
                    TextField("メールアドレス", text: $email)
                        .textInputAutocapitalization(.never)
                        .keyboardType(.emailAddress)
                        .textContentType(.username)
                    Divider()
                    SecureField("パスワード", text: $password)
                        .textContentType(.password)
                }
                .padding()
                .glassEffect(in: .rect(cornerRadius: 20))

                VStack(spacing: 12) {
                    Button {
                        Task { await auth.signIn(email: email, password: password) }
                    } label: {
                        Text("ログイン").frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.glassProminent)
                    .disabled(email.isEmpty || password.isEmpty)

                    Button {
                        Task { await auth.signInWithGoogle() }
                    } label: {
                        HStack(spacing: 10) {
                            Image("GoogleLogo")
                                .resizable()
                                .scaledToFit()
                                .frame(width: 18, height: 18)
                            Text("Google でログイン")
                        }
                        .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.glass)

                    SignInWithAppleButton(.signIn) { request in
                        auth.configureAppleRequest(request)
                    } onCompletion: { result in
                        Task { await auth.handleAppleCompletion(result) }
                    }
                    .signInWithAppleButtonStyle(.black)
                    .frame(height: 48)
                    .clipShape(.capsule)
                }

                if let error = auth.errorMessage {
                    Text(error)
                        .font(.caption).foregroundStyle(.red)
                        .multilineTextAlignment(.center)
                }
                Spacer()
            }
            .padding(24)
        }
    }
}
