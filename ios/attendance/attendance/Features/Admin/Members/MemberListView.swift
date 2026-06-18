import SwiftUI
import UIKit

/// メンバー管理画面。active/archived をタブ切り替えし、追加/編集/アーカイブ/復元/削除を行う。
struct MemberListView: View {
    @StateObject private var vm: MemberAdminViewModel
    @State private var showArchived = false
    @State private var search = ""
    @State private var formTarget: FormTarget?
    @State private var confirm: ConfirmAction?
    @State private var selectedMemberIds: Set<UUID> = []
    @State private var exportedFile: ExportedFile?
    @State private var showImport = false

    init(team: ManageableTeam) {
        _vm = StateObject(wrappedValue: MemberAdminViewModel(team: team))
    }

    /// 追加 or 編集（編集時は現在のグループ所属を読み込んで渡す）。
    struct FormTarget: Identifiable {
        let id = UUID()
        let member: Member?
        let currentGroupIds: Set<UUID>
    }

    private var members: [Member] {
        let base = showArchived ? vm.archivedMembers : vm.activeMembers
        guard !search.isEmpty else { return base }
        return base.filter { $0.name.localizedCaseInsensitiveContains(search) }
    }

    var body: some View {
        List(selection: $selectedMemberIds) {
            Section {
                Picker("表示", selection: $showArchived) {
                    Text("在籍 (\(vm.activeMembers.count))").tag(false)
                    Text("卒業/退会 (\(vm.archivedMembers.count))").tag(true)
                }
                .pickerStyle(.segmented)
            }

            Section {
                NavigationLink {
                    InvitationListView(team: vm.team)
                } label: {
                    Label("招待の管理", systemImage: "qrcode")
                }
            }

            if members.isEmpty, !vm.isLoading {
                ContentUnavailableView(
                    showArchived ? "アーカイブされたメンバーはいません" : "メンバーがいません",
                    systemImage: "person.crop.circle.badge.questionmark"
                )
            }

            ForEach(members) { member in
                Button { Task { await openEdit(member) } } label: {
                    MemberRow(member: member)
                }
                .tint(.primary)
                .tag(member.id)
                .swipeActions(edge: .trailing, allowsFullSwipe: false) {
                    Button(role: .destructive) {
                        confirm = ConfirmAction(
                            title: AppMessages.confirmDelete(member.name),
                            buttonTitle: "削除", action: { Task { await vm.deleteMember(member) } }
                        )
                    } label: { Label("削除", systemImage: "trash") }

                    if showArchived {
                        Button { Task { await vm.setArchived(member, archived: false) } }
                            label: { Label("復元", systemImage: "arrow.uturn.backward") }
                            .tint(.blue)
                    } else {
                        Button { Task { await vm.setArchived(member, archived: true) } }
                            label: { Label("アーカイブ", systemImage: "archivebox") }
                            .tint(.orange)
                    }
                }
                .swipeActions(edge: .leading, allowsFullSwipe: false) {
                    if member.familyId == nil && !showArchived {
                        Button { Task { await vm.createInvite(for: member) } } label: {
                            Label("招待", systemImage: "qrcode")
                        }
                        .tint(.blue)
                    }
                }
            }
        }
        .navigationTitle("メンバー管理")
        .searchable(text: $search, prompt: "名前で検索")
        .overlay { if vm.isLoading && vm.activeMembers.isEmpty { ProgressView() } }
        .toolbar {
            ToolbarItem(placement: .topBarLeading) { EditButton() }
            ToolbarItem(placement: .topBarTrailing) {
                Menu {
                    Button { formTarget = FormTarget(member: nil, currentGroupIds: []) } label: {
                        Label("メンバーを追加", systemImage: "person.badge.plus")
                    }
                    Button { Task { await vm.syncAllGroups() } } label: {
                        Label("グループを再同期", systemImage: "arrow.triangle.2.circlepath")
                    }
                    Button { showImport = true } label: {
                        Label("CSVから取り込む", systemImage: "square.and.arrow.down")
                    }
                    Button { Task { exportedFile = await vm.exportCSV().map(ExportedFile.init) } } label: {
                        Label("CSVを書き出す", systemImage: "square.and.arrow.up")
                    }
                } label: { Image(systemName: "ellipsis.circle") }
            }
            if !selectedMemberIds.isEmpty {
                ToolbarItem(placement: .bottomBar) {
                    Button(showArchived ? "選択したメンバーを復元" : "選択したメンバーをアーカイブ") {
                        let ids = Array(selectedMemberIds)
                        Task {
                            await vm.bulkArchive(ids, archived: !showArchived)
                            selectedMemberIds.removeAll()
                        }
                    }
                }
            }
        }
        .sheet(item: $formTarget) { target in
            MemberFormView(
                team: vm.team, editing: target.member, groups: vm.groups,
                currentGroupIds: target.currentGroupIds,
                onSaved: { Task { await vm.load() } }
            )
        }
        .confirmDialog($confirm)
        .sheet(item: $exportedFile) { file in
            ActivityShareSheet(items: [file.url])
        }
        .sheet(isPresented: $showImport) {
            MemberImportView(vm: vm)
        }
        .alert("エラー", isPresented: .constant(vm.errorMessage != nil)) {
            Button("OK") { vm.errorMessage = nil }
        } message: { Text(vm.errorMessage ?? "") }
        .overlay(alignment: .bottom) { ToastView(message: $vm.toast) }
        .task { await vm.load() }
    }

    private func openEdit(_ member: Member) async {
        let ids = await vm.currentGroupIds(for: member.id)
        formTarget = FormTarget(member: member, currentGroupIds: ids)
    }
}

private struct ExportedFile: Identifiable {
    let id = UUID()
    let url: URL
}

struct ActivityShareSheet: UIViewControllerRepresentable {
    let items: [Any]
    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: items, applicationActivities: nil)
    }
    func updateUIViewController(_ controller: UIActivityViewController, context: Context) {}
}

private struct MemberRow: View {
    let member: Member

    var body: some View {
        HStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 2) {
                Text(member.name).font(.body)
                HStack(spacing: 6) {
                    if let role = member.role, role != "general" {
                        Text(MemberRole(rawValue: role)?.label ?? role)
                            .font(.caption2)
                            .padding(.horizontal, 6).padding(.vertical, 2)
                            .background(.blue.opacity(0.15), in: Capsule())
                            .foregroundStyle(.blue)
                    }
                    if let g = member.graduationYear {
                        Text("\(g)卒").font(.caption2).foregroundStyle(.secondary)
                    }
                    if member.familyId == nil {
                        Text("未連携").font(.caption2).foregroundStyle(.orange)
                    }
                }
            }
            Spacer()
            Image(systemName: "chevron.right").font(.caption).foregroundStyle(.tertiary)
        }
    }
}

/// 軽量トースト（操作成功を一時表示）。
struct ToastView: View {
    @Binding var message: String?

    var body: some View {
        if let message {
            Text(message)
                .font(.subheadline).padding(.horizontal, 16).padding(.vertical, 10)
                .background(.ultraThinMaterial, in: Capsule())
                .padding(.bottom, 24)
                .transition(.move(edge: .bottom).combined(with: .opacity))
                .task {
                    try? await Task.sleep(nanoseconds: 1_800_000_000)
                    withAnimation { self.message = nil }
                }
        }
    }
}
