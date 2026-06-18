import UIKit
import CoreImage.CIFilterBuiltins

enum InvitationDocumentGenerator {
    static func qrImage(for url: URL) -> UIImage? {
        let filter = CIFilter.qrCodeGenerator()
        filter.message = Data(url.absoluteString.utf8)
        filter.correctionLevel = "M"
        guard let output = filter.outputImage?.transformed(by: CGAffineTransform(scaleX: 10, y: 10)),
              let cg = CIContext().createCGImage(output, from: output.extent) else { return nil }
        return UIImage(cgImage: cg)
    }

    static func pdf(teamName: String, names: String, code: String, pin: String, url: URL) throws -> URL {
        let target = FileManager.default.temporaryDirectory.appendingPathComponent("attendance-invitation-\(code).pdf")
        let renderer = UIGraphicsPDFRenderer(bounds: CGRect(x: 0, y: 0, width: 595, height: 842))
        try renderer.writePDF(to: target) { context in
            context.beginPage()
            let title = "Attendance 連携のご案内"
            title.draw(at: CGPoint(x: 48, y: 55), withAttributes: [.font: UIFont.boldSystemFont(ofSize: 24)])
            "組織: \(teamName)\n対象: \(names)".draw(in: CGRect(x: 48, y: 105, width: 500, height: 70), withAttributes: [.font: UIFont.systemFont(ofSize: 15)])
            "連携コード  \(code)\nPIN            \(pin)".draw(in: CGRect(x: 48, y: 185, width: 500, height: 80), withAttributes: [.font: UIFont.monospacedSystemFont(ofSize: 20, weight: .bold)])
            if let qr = qrImage(for: url) { qr.draw(in: CGRect(x: 170, y: 290, width: 255, height: 255)) }
            "アプリの連携画面でコードとPINを入力するか、QRコードを読み取ってください。\n\(url.absoluteString)"
                .draw(in: CGRect(x: 48, y: 585, width: 500, height: 120), withAttributes: [.font: UIFont.systemFont(ofSize: 13)])
        }
        return target
    }
}
