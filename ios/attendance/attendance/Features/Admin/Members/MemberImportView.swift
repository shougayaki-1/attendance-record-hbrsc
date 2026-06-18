import SwiftUI
import UniformTypeIdentifiers
import Supabase

/// CSV からメンバーを一括追加する。書き出した CSV と同じ列
/// （name,email,role,birthday,groups）を想定し、既存の admin_add_member RPC を行ごとに呼ぶ。
struct MemberImportView: View {
    @ObservedObject var vm: MemberAdminViewModel
    @Environment(\.dismiss) private var dismiss

    @State private var rows: [ImportRow] = []
    @State private var picking = false
    @State private var importing = false
    @State private var parseError: String?
    @State private var resultMessage: String?

    private var addableCount: Int { rows.filter { $0.status == .willAdd }.count }

    struct ImportRow: Identifiable {
        let id = UUID()
        let name: String
        let email: String?
        let role: String
        let birthday: String?
        let groupIds: [UUID]
        let unknownGroups: [String]
        var status: Status

        enum Status: Equatable {
            case willAdd
            case skipDuplicate
            case invalid(String)
        }
    }

    var body: some View {
        NavigationStack {
            Group {
                if rows.isEmpty {
                    emptyState
                } else {
                    rowList
                }
            }
            .navigationTitle("CSVから取り込み")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("閉じる") { dismiss() } }
                if !rows.isEmpty {
                    ToolbarItem(placement: .confirmationAction) {
                        Button("\(addableCount)名を追加") { Task { await runImport() } }
                            .disabled(addableCount == 0 || importing)
                    }
                }
            }
            .overlay { if importing { ProgressView("取り込み中…") } }
            .fileImporter(isPresented: $picking, allowedContentTypes: [.commaSeparatedText, .plainText]) { result in
                handlePicked(result)
            }
            .alert("CSVエラー", isPresented: .constant(parseError != nil)) {
                Button("OK") { parseError = nil }
            } message: { Text(parseError ?? "") }
            .alert("完了", isPresented: .constant(resultMessage != nil)) {
                Button("OK") { resultMessage = nil; dismiss() }
            } message: { Text(resultMessage ?? "") }
        }
    }

    private var emptyState: some View {
        ContentUnavailableView {
            Label("CSVを選択", systemImage: "tablecells")
        } description: {
            Text("name, email, role, birthday, groups の列を持つCSVを選んでください。1行目はヘッダーです。")
        } actions: {
            Button("CSVファイルを選択") { picking = true }
                .buttonStyle(.borderedProminent)
        }
    }

    private var rowList: some View {
        List {
            Section {
                ForEach(rows) { row in
                    HStack(spacing: 10) {
                        statusIcon(row.status)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(row.name.isEmpty ? "(名前なし)" : row.name).font(.subheadline.bold())
                            HStack(spacing: 6) {
                                if let email = row.email { Text(email).font(.caption2).foregroundStyle(.secondary) }
                                if !row.groupIds.isEmpty {
                                    Text("グループ\(row.groupIds.count)").font(.caption2).foregroundStyle(.secondary)
                                }
                            }
                            if !row.unknownGroups.isEmpty {
                                Text("未登録グループ: \(row.unknownGroups.joined(separator: ", "))")
                                    .font(.caption2).foregroundStyle(.orange)
                            }
                            if case let .invalid(reason) = row.status {
                                Text(reason).font(.caption2).foregroundStyle(.red)
                            }
                        }
                        Spacer()
                    }
                }
            } header: {
                Text("追加予定 \(addableCount)件 / 全\(rows.count)件")
            } footer: {
                Text("同名の在籍メンバーがいる行はスキップします。役割と誕生日(YYYY-MM-DD)は任意です。")
            }

            Button("別のCSVを選び直す") { picking = true }
        }
    }

    @ViewBuilder
    private func statusIcon(_ status: ImportRow.Status) -> some View {
        switch status {
        case .willAdd:
            Image(systemName: "plus.circle.fill").foregroundStyle(.green)
        case .skipDuplicate:
            Image(systemName: "minus.circle").foregroundStyle(.secondary)
        case .invalid:
            Image(systemName: "exclamationmark.triangle.fill").foregroundStyle(.red)
        }
    }

    // MARK: - ファイル取り込み・パース

    private func handlePicked(_ result: Result<URL, Error>) {
        switch result {
        case .failure(let error):
            parseError = error.localizedDescription
        case .success(let url):
            let needsStop = url.startAccessingSecurityScopedResource()
            defer { if needsStop { url.stopAccessingSecurityScopedResource() } }
            do {
                let data = try Data(contentsOf: url)
                guard let text = String(data: data, encoding: .utf8) ?? String(data: data, encoding: .shiftJIS) else {
                    parseError = "文字コードを判別できませんでした（UTF-8推奨）"
                    return
                }
                rows = parse(text)
                if rows.isEmpty { parseError = "有効な行が見つかりませんでした" }
            } catch {
                parseError = error.localizedDescription
            }
        }
    }

    private func parse(_ text: String) -> [ImportRow] {
        let records = CSVParser.parse(text)
        guard let header = records.first else { return [] }
        let cols = header.map { $0.lowercased().trimmingCharacters(in: .whitespaces) }
        func index(_ name: String) -> Int? { cols.firstIndex(of: name) }
        let iName = index("name"), iEmail = index("email"), iRole = index("role")
        let iBirthday = index("birthday"), iGroups = index("groups")
        guard iName != nil else { return [] }   // name 列は必須

        let groupByName = Dictionary(
            vm.groups.map { ($0.name.lowercased(), $0.id) }, uniquingKeysWith: { a, _ in a }
        )
        let existingNames = Set((vm.activeMembers + vm.archivedMembers)
            .map { $0.name.lowercased().trimmingCharacters(in: .whitespaces) })

        func field(_ record: [String], _ idx: Int?) -> String? {
            guard let idx, idx < record.count else { return nil }
            let v = record[idx].trimmingCharacters(in: .whitespaces)
            return v.isEmpty ? nil : v
        }

        var result: [ImportRow] = []
        for record in records.dropFirst() {
            if record.allSatisfy({ $0.trimmingCharacters(in: .whitespaces).isEmpty }) { continue }
            let name = field(record, iName) ?? ""
            let email = field(record, iEmail)
            let role = normalizeRole(field(record, iRole))
            let birthday = normalizeBirthday(field(record, iBirthday))

            var groupIds: [UUID] = []
            var unknown: [String] = []
            if let raw = field(record, iGroups) {
                for token in raw.split(whereSeparator: { $0 == "/" || $0 == ";" }) {
                    let key = token.trimmingCharacters(in: .whitespaces)
                    if key.isEmpty { continue }
                    if let id = groupByName[key.lowercased()] { groupIds.append(id) }
                    else { unknown.append(key) }
                }
            }

            let status: ImportRow.Status
            if name.isEmpty {
                status = .invalid("名前が空です")
            } else if existingNames.contains(name.lowercased()) {
                status = .skipDuplicate
            } else {
                status = .willAdd
            }
            result.append(ImportRow(
                name: name, email: email, role: role, birthday: birthday,
                groupIds: groupIds, unknownGroups: unknown, status: status
            ))
        }
        return result
    }

    private func normalizeRole(_ raw: String?) -> String {
        switch raw?.lowercased() {
        case "admin": return "admin"
        case "manager": return "manager"
        default: return "general"   // owner は付与不可。不明値も一般扱い。
        }
    }

    private func normalizeBirthday(_ raw: String?) -> String? {
        guard let raw else { return nil }
        let normalized = raw.replacingOccurrences(of: "/", with: "-")
        let parts = normalized.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return nil }
        return String(format: "%04d-%02d-%02d", parts[0], parts[1], parts[2])
    }

    // MARK: - 実行

    private func runImport() async {
        importing = true
        defer { importing = false }
        var ok = 0, fail = 0
        for row in rows where row.status == .willAdd {
            do {
                struct P: Encodable {
                    let p_team_id: UUID; let p_name: String; let p_birthday: String?
                    let p_role: String; let p_email: String?; let p_group_ids: [UUID]
                    let p_expires_in: String
                }
                let _: AdminRPCResult = try await supabase.rpc("admin_add_member", params: P(
                    p_team_id: vm.team.id, p_name: row.name, p_birthday: row.birthday,
                    p_role: row.role, p_email: row.email, p_group_ids: row.groupIds, p_expires_in: "30"
                )).execute().value
                ok += 1
            } catch {
                fail += 1
            }
        }
        await vm.load()
        resultMessage = fail == 0 ? "\(ok)名を追加しました" : "\(ok)名を追加（\(fail)件は失敗）"
    }
}

/// 最小限の RFC4180 CSV パーサ（ダブルクォート・"" エスケープ・CRLF/LF・BOM 対応）。
enum CSVParser {
    static func parse(_ raw: String) -> [[String]] {
        var text = raw
        if text.hasPrefix("\u{feff}") { text.removeFirst() }

        var records: [[String]] = []
        var field = ""
        var record: [String] = []
        var inQuotes = false
        let scalars = Array(text)
        var i = 0
        while i < scalars.count {
            let c = scalars[i]
            if inQuotes {
                if c == "\"" {
                    if i + 1 < scalars.count && scalars[i + 1] == "\"" { field.append("\""); i += 1 }
                    else { inQuotes = false }
                } else {
                    field.append(c)
                }
            } else {
                switch c {
                case "\"": inQuotes = true
                case ",": record.append(field); field = ""
                case "\n":
                    record.append(field); field = ""
                    records.append(record); record = []
                case "\r":
                    break   // CRLF の \r は無視（次の \n で改行確定）
                default: field.append(c)
                }
            }
            i += 1
        }
        // 末尾フィールド/レコードを回収
        if !field.isEmpty || !record.isEmpty {
            record.append(field)
            records.append(record)
        }
        return records
    }
}
