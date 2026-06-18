import SwiftUI

/// `Identifiable` でない値を複数選択肢として表示するための軽量ラッパー。
struct MultiSelectOption<Value: Hashable>: Identifiable {
    let id: Value
    let title: String
}

/// フォーム内では要約だけを表示し、詳細画面で複数項目を選択する共通フィールド。
struct MultiSelectField<Item: Identifiable>: View where Item.ID: Hashable {
    let title: String
    let items: [Item]
    let label: (Item) -> String
    @Binding var selection: Set<Item.ID>
    var emptyMeansAll = false
    var countLabel: (Int) -> String = { "\($0)件選択" }

    private var summary: String {
        if selection.isEmpty {
            return emptyMeansAll ? "全員" : "未選択"
        }
        return countLabel(selection.count)
    }

    var body: some View {
        NavigationLink {
            List(items) { item in
                let isSelected = selection.contains(item.id)
                Button {
                    if isSelected {
                        selection.remove(item.id)
                    } else {
                        selection.insert(item.id)
                    }
                } label: {
                    HStack {
                        Text(label(item)).foregroundStyle(.primary)
                        Spacer()
                        Image(systemName: isSelected ? "checkmark.circle.fill" : "circle")
                            .foregroundStyle(isSelected ? Color.accentColor : Color.secondary)
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(label(item))
                .accessibilityValue(isSelected ? "選択中" : "未選択")
            }
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
        } label: {
            LabeledContent(title, value: summary)
        }
        .accessibilityValue(summary)
    }
}
