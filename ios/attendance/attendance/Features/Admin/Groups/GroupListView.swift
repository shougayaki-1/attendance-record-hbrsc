import SwiftUI

/// グループ管理。MemberListView から共有 VM を受け取り、CRUD を行う。
struct GroupListView: View {
    @ObservedObject var vm: MemberAdminViewModel
    @State private var editing: GroupFull?
    @State private var showingNew = false
    @State private var confirm: ConfirmAction?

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
                Section("対象学年（選択するとメンバーを自動所属）") {
                    ForEach(offsetRange, id: \.self) { offset in
                        Toggle(GradeLabel.label(forOffset: offset), isOn: Binding(
                            get: { selectedOffsets.contains(offset) },
                            set: { on in if on { selectedOffsets.insert(offset) } else { selectedOffsets.remove(offset) } }
                        ))
                    }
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
