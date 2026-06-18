import SwiftUI

/// 説明・お知らせ本文を Markdown としてレンダリングする軽量ビュー。
/// 標準の AttributedString(markdown:) を使い、太字・斜体・リンクを表示しつつ
/// 改行や空白はそのまま保持する（inlineOnlyPreservingWhitespace）。
struct MarkdownText: View {
    let text: String
    var font: Font = .body
    var color: Color = .primary

    var body: some View {
        Text(attributed)
            .font(font)
            .foregroundStyle(color)
            .tint(.blue) // リンク色
            .textSelection(.enabled)
    }

    private var attributed: AttributedString {
        let options = AttributedString.MarkdownParsingOptions(
            allowsExtendedAttributes: true,
            interpretedSyntax: .inlineOnlyPreservingWhitespace
        )
        return (try? AttributedString(markdown: text, options: options))
            ?? AttributedString(text)
    }
}
