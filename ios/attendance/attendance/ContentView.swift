//
//  ContentView.swift
//  attendance
//
//  Created by 安部祥太朗 on 2026/06/18.
//

import SwiftUI

/// ログイン後のメインタブ。
struct RootTabView: View {
    @State private var canManage = false

    var body: some View {
        TabView {
            NavigationStack { EventListView() }
                .tabItem { Label("イベント", systemImage: "calendar") }

            NavigationStack { AnnouncementListView() }
                .tabItem { Label("お知らせ", systemImage: "bell") }

            // 管理権限のある組織が1件以上あるときだけ「管理」タブを出す
            if canManage {
                NavigationStack { AdminHomeView() }
                    .tabItem { Label("管理", systemImage: "slider.horizontal.3") }
            }

            NavigationStack { SettingsView() }
                .tabItem { Label("設定", systemImage: "gearshape") }
        }
        .task {
            // ログイン済みになったら APNs 登録を要求
            await PushManager.shared.requestAuthorizationAndRegister()
            let teams = (try? await AdminAccess.loadManageableTeams()) ?? []
            canManage = !teams.isEmpty
        }
    }
}
