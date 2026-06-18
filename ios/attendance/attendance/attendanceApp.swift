//
//  attendanceApp.swift
//  attendance
//
//  Created by 安部祥太朗 on 2026/06/18.
//

import SwiftUI

@main
struct attendanceApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @StateObject private var auth = AuthViewModel()
    @State private var webDestination: WebDestination?

    var body: some Scene {
        WindowGroup {
            Group {
                if auth.isLoading {
                    ProgressView()
                } else if auth.isPasswordRecovery {
                    PasswordRecoveryView()
                } else if auth.isAuthenticated {
                    RootTabView()
                } else {
                    LoginView()
                }
            }
            .environmentObject(auth)
            .onOpenURL { url in
                if url.scheme == "jp.setb.attendance" || url.absoluteString.contains("type=recovery") {
                    Task { await auth.handleOpenURL(url) }
                } else if url.scheme == "https" || url.scheme == "http" {
                    webDestination = WebDestination(url: url)
                }
            }
            .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                if let url = activity.webpageURL { webDestination = WebDestination(url: url) }
            }
            .sheet(item: $webDestination) { WebHandoffView(url: $0.url).ignoresSafeArea() }
        }
    }
}
