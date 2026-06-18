import Foundation
import Combine
import Supabase
import AuthenticationServices
import CryptoKit

/// 認証状態を保持し、ログイン状態に応じてルーティングを切り替えるための ViewModel。
@MainActor
final class AuthViewModel: ObservableObject {
    @Published var session: Session?
    @Published var isLoading = true
    @Published var errorMessage: String?
    @Published var message: String?
    @Published var isPasswordRecovery = false

    /// Sign in with Apple の nonce（リプレイ攻撃対策）。リクエスト発行時に生成し検証時に渡す。
    private var currentNonce: String?

    /// OAuth(Google) の Web 認証フロー用。
    private let webAuth = WebAuthCoordinator()
    /// Info.plist の URL Types に登録するカスタムスキーム。
    private let callbackScheme = "jp.setb.attendance"

    var isAuthenticated: Bool { session != nil }

    init() {
        Task { await observeAuthState() }
    }

    /// セッション変化を監視（初期復元・ログイン・ログアウト）。
    func observeAuthState() async {
        for await state in supabase.auth.authStateChanges {
            self.session = state.session
            self.isLoading = false
        }
    }

    // MARK: - Email

    func signIn(email: String, password: String) async {
        await run {
            _ = try await supabase.auth.signIn(email: email, password: password)
        }
    }

    func signUp(email: String, password: String) async {
        await run {
            _ = try await supabase.auth.signUp(email: email, password: password)
            self.message = "確認メールを送信しました。メール内のリンクから登録を完了してください。"
        }
    }

    func sendPasswordReset(email: String) async {
        await run {
            try await supabase.auth.resetPasswordForEmail(
                email,
                redirectTo: URL(string: "\(self.callbackScheme)://password-recovery")
            )
            self.message = "パスワード再設定メールを送信しました。"
        }
    }

    func updatePassword(_ password: String) async -> Bool {
        errorMessage = nil
        do {
            try await supabase.auth.update(user: UserAttributes(password: password))
            isPasswordRecovery = false
            message = "パスワードを更新しました。"
            return true
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }

    func handleOpenURL(_ url: URL) async {
        do {
            try await supabase.auth.handle(url)
            if url.host == "password-recovery" || url.absoluteString.contains("type=recovery") {
                isPasswordRecovery = true
            }
        } catch {
            errorMessage = "リンクを処理できませんでした。もう一度お試しください。"
        }
    }

    // MARK: - Google（ASWebAuthenticationSession を自前アンカーで起動）

    func signInWithGoogle() async {
        await run {
            try await supabase.auth.signInWithOAuth(
                provider: .google,
                redirectTo: URL(string: "\(self.callbackScheme)://login-callback")
            ) { url in
                try await self.webAuth.start(url: url, callbackScheme: self.callbackScheme)
            }
        }
    }

    // MARK: - Sign in with Apple

    /// ASAuthorizationAppleIDButton の request 設定に使う。nonce をハッシュして付与。
    func configureAppleRequest(_ request: ASAuthorizationAppleIDRequest) {
        let nonce = Self.randomNonceString()
        currentNonce = nonce
        request.requestedScopes = [.fullName, .email]
        request.nonce = Self.sha256(nonce)
    }

    /// ASAuthorizationController の完了ハンドラから呼ぶ。
    func handleAppleCompletion(_ result: Result<ASAuthorization, Error>) async {
        switch result {
        case .failure(let error):
            self.errorMessage = error.localizedDescription
        case .success(let auth):
            guard
                let credential = auth.credential as? ASAuthorizationAppleIDCredential,
                let tokenData = credential.identityToken,
                let idToken = String(data: tokenData, encoding: .utf8),
                let nonce = currentNonce
            else {
                self.errorMessage = "Apple 認証情報の取得に失敗しました"
                return
            }
            await run {
                try await supabase.auth.signInWithIdToken(
                    credentials: .init(provider: .apple, idToken: idToken, nonce: nonce)
                )
            }
        }
    }

    // MARK: - Sign out

    func signOut() async {
        await run { try await supabase.auth.signOut() }
    }

    // MARK: - Helpers

    private func run(_ operation: @escaping () async throws -> Void) async {
        errorMessage = nil
        message = nil
        do {
            try await operation()
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    private static func randomNonceString(length: Int = 32) -> String {
        let charset = Array("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-._")
        var result = ""
        var remaining = length
        while remaining > 0 {
            let randoms: [UInt8] = (0..<16).map { _ in UInt8.random(in: 0...255) }
            for random in randoms where remaining > 0 {
                if random < charset.count * (256 / charset.count) {
                    result.append(charset[Int(random) % charset.count])
                    remaining -= 1
                }
            }
        }
        return result
    }

    private static func sha256(_ input: String) -> String {
        SHA256.hash(data: Data(input.utf8)).map { String(format: "%02x", $0) }.joined()
    }
}
