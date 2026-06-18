import SwiftUI
import VisionKit
import Vision

/// QR コードを読み取るスキャナ（VisionKit DataScanner）。
/// Info.plist に NSCameraUsageDescription が必要。シミュレータでは非対応。
struct QRScannerView: UIViewControllerRepresentable {
    var onScan: (String) -> Void

    func makeUIViewController(context: Context) -> DataScannerViewController {
        let scanner = DataScannerViewController(
            recognizedDataTypes: [.barcode(symbologies: [.qr])],
            qualityLevel: .balanced,
            isHighlightingEnabled: true
        )
        scanner.delegate = context.coordinator
        return scanner
    }

    func updateUIViewController(_ uiViewController: DataScannerViewController, context: Context) {
        try? uiViewController.startScanning()
    }

    func makeCoordinator() -> Coordinator { Coordinator(onScan: onScan) }

    final class Coordinator: NSObject, DataScannerViewControllerDelegate {
        let onScan: (String) -> Void
        private var handled = false
        init(onScan: @escaping (String) -> Void) { self.onScan = onScan }

        func dataScanner(_ dataScanner: DataScannerViewController,
                         didAdd addedItems: [RecognizedItem],
                         allItems: [RecognizedItem]) {
            guard !handled else { return }
            for item in addedItems {
                if case let .barcode(barcode) = item, let value = barcode.payloadStringValue {
                    handled = true
                    onScan(value)
                    break
                }
            }
        }
    }
}

/// スキャナをシート表示するためのラッパ。読み取ったら onCode を返して閉じる。
struct QRScannerSheet: View {
    var onCode: (String) -> Void
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            Group {
                if DataScannerViewController.isSupported && DataScannerViewController.isAvailable {
                    QRScannerView { value in
                        onCode(parseCode(value))
                        dismiss()
                    }
                    .ignoresSafeArea()
                } else {
                    ContentUnavailableView(
                        "スキャンできません",
                        systemImage: "qrcode.viewfinder",
                        description: Text("この端末ではカメラスキャンに対応していません。コードを手入力してください。")
                    )
                }
            }
            .navigationTitle("QR を読み取る")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("閉じる") { dismiss() }
                }
            }
        }
    }

    /// Web の qr-scanner-dialog と同じ解釈：URL なら code クエリ、そうでなければ生文字列。
    private func parseCode(_ raw: String) -> String {
        if let comps = URLComponents(string: raw),
           let code = comps.queryItems?.first(where: { $0.name == "code" })?.value {
            return code
        }
        return raw.trimmingCharacters(in: .whitespacesAndNewlines)
    }
}
