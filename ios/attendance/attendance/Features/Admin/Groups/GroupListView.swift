import SwiftUI

/// グループの作成・編集・削除を行う管理画面。
struct GroupListView: View {
    @StateObject private var vm: MemberAdminViewModel
    @State private var editing: GroupFull?
    @State private var showingNew = false
    @State private var confirm: ConfirmAction?

    init(team: ManageableTeam) {
        _vm = StateObject(wrappedValue: MemberAdminViewModel(team: team))
    }

    var body: some View {
        List {
            if vm.groups.isEmpty {
                ContentUnavailableView("グループがありません", systemImage: "person.3")
            }
            ForEach(vm.groups) { group in
                Button { editing = group } label: {
                    HStack {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(group.name).foregroundStyle(.primary)
                            if let offsets = group.targetGradOffsets, !offsets.isEmpty {
                                Text(offsets.map { GradeLabel.label(forOffset: $0) }.joined(separator: "・"))
                                    .font(.caption2).foregroundStyle(.secondary)
                            }
                        }
                        Spacer()
                        Image(systemName: "chevron.right").font(.caption).foregroundStyle(.tertiary)
                    }
                }
                .tint(.primary)
                .swipeActions(edge: .trailing) {
                    Button(role: .destructive) {
                        confirm = ConfirmAction(
                            title: AppMessages.confirmDelete(group.name),
                            buttonTitle: "削除", action: { Task { await vm.deleteGroup(group) } }
                        )
                    } label: { Label("削除", systemImage: "trash") }
                }
            }
        }
        .navigationTitle("グループ管理")
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { showingNew = true } label: { Image(systemName: "plus") }
            }
        }
        .sheet(isPresented: $showingNew) {
            GroupFormView(vm: vm, editing: nil)
        }
        .sheet(item: $editing) { group in
            GroupFormView(vm: vm, editing: group)
        }
        .confirmDialog($confirm)
        .overlay(alignment: .bottom) { ToastView(message: $vm.toast) }
        .overlay { if vm.isLoading && vm.groups.isEmpty { ProgressView() } }
        .task { await vm.load() }
    }
}

struct GroupFormView: View {
    @ObservedObject var vm: MemberAdminViewModel
    let editing: GroupFull?
    @Environment(\.dismiss) private var dismiss

    @State private var name = ""
    @State private var parentId: UUID?
    @State private var selectedOffsets: Set<Int> = []
    @State private var saving = false

    private let offsetRange = Array(-11...11)

    var body: some View {
        NavigationStack {
            Form {
                Section("基本") {
                    TextField("グループ名", text: $name)
                    Picker("親グループ", selection: $parentId) {
                        Text("なし").tag(UUID?.none)
                        ForEach(vm.groups.filter { $0.id != editing?.id }) {
                            Text($0.name).tag(UUID?.some($0.id))
                        }
                    }
                }
                Section {
                    MultiSelectField(
                        title: "対象学年",
                        items: offsetRange.map {
                            MultiSelectOption(id: $0, title: GradeLabel.label(forOffset: $0))
                        },
                        label: \.title,
                        selection: $selectedOffsets,
                        countLabel: { "\($0)学年" }
                    )
                } header: {
                    Text("対象")
                } footer: {
                    Text("選択した学年のメンバーは自動で所属します。")
                }
            }
            .navigationTitle(editing == nil ? "グループ作成" : "グループ編集")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("キャンセル") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("保存") { Task { await save() } }
                        .disabled(name.trimmingCharacters(in: .whitespaces).isEmpty || saving)
                }
            }
            .onAppear {
                if let g = editing {
                    name = g.name
                    parentId = g.parentGroupId
                    selectedOffsets = Set(g.targetGradOffsets ?? [])
                }
            }
        }
    }

    private func save() async {
        saving = true
        await vm.saveGroup(
            id: editing?.id,
            name: name.trimmingCharacters(in: .whitespaces),
            parentId: parentId,
            offsets: Array(selectedOffsets).sorted()
        )
        saving = false
        dismiss()
    }
}
