import Foundation
import UIKit
import AuthenticationServices

/// ASWebAuthenticationSession を「自前の表示アンカー」で起動するためのコーディネータ。
/// supabase-swift の signInWithOAuth(launchFlow:) に渡して使う。
/// 既定の presentation anchor 解決で落ちる問題（Google ログイン時のクラッシュ）を回避する。
@MainActor
final class WebAuthCoordinator: NSObject, ASWebAuthenticationPresentationContextProviding {
    private var session: ASWebAuthenticationSession?

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let scene = scenes.first { $0.activationState == .foregroundActive } ?? scenes.first
        if let keyWindow = scene?.keyWindow { return keyWindow }
        // iOS 26 で UIWindow()/ASPresentationAnchor() は非推奨のため scene から生成する
        return UIWindow(windowScene: scene ?? scenes.first!)
    }

    /// 認証 URL を開き、コールバック URL を返す。
    func start(url: URL, callbackScheme: String) async throws -> URL {
        try await withCheckedThrowingContinuation { continuation in
            let session = ASWebAuthenticationSession(
                url: url,
                callbackURLScheme: callbackScheme
            ) { callbackURL, error in
                if let error {
                    continuation.resume(throwing: error)
                } else if let callbackURL {
                    continuation.resume(returning: callbackURL)
                } else {
                    continuation.resume(throwing: URLError(.badServerResponse))
                }
            }
            session.presentationContextProvider = self
            session.prefersEphemeralWebBrowserSession = false
            self.session = session
            if !session.start() {
                continuation.resume(throwing: URLError(.cannotOpenFile))
            }
        }
    }
}
