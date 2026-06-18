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

    var body: some Scene {
        WindowGroup {
            Group {
                if auth.isLoading {
                    ProgressView()
                } else if auth.isAuthenticated {
                    RootTabView()
                } else {
                    LoginView()
                }
            }
            .environmentObject(auth)
        }
    }
}
