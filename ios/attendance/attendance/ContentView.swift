//
//  ContentView.swift
//  attendance
//
//  Created by 安部祥太朗 on 2026/06/18.
//

import SwiftUI

/// ログイン後のメインタブ。
struct RootTabView: View {
    @Environment(\.scenePhase) private var scenePhase
    var body: some View {
        TabView {
            NavigationStack { EventListView() }
                .tabItem { Label("イベント", systemImage: "calendar") }

            NavigationStack { AnnouncementListView() }
                .tabItem { Label("お知らせ", systemImage: "bell") }

            NavigationStack { AdminHomeView() }
                .tabItem { Label("管理", systemImage: "slider.horizontal.3") }

            NavigationStack { SettingsView() }
                .tabItem { Label("設定", systemImage: "gearshape") }
        }
        .task {
            // ログイン済みになったら APNs 登録を要求
            await PushManager.shared.requestAuthorizationAndRegister()
            await RealtimeCoordinator.shared.start()
        }
        .onDisappear { Task { await RealtimeCoordinator.shared.stop() } }
        .onChange(of: scenePhase) { phase in
            if phase == .active {
                NotificationCenter.default.post(name: .appDataShouldRefresh, object: nil)
            }
        }
    }
}
