import Foundation
import Supabase

struct APIErrorBody: Decodable {
    let error: String?
}

struct MutationAPIResponse: Decodable {
    let success: Bool
    let id: UUID?
    let warnings: [String]?
}

struct EmptyAPIRequest: Encodable {}

enum APIClientError: LocalizedError {
    case invalidURL
    case server(String)

    var errorDescription: String? {
        switch self {
        case .invalidURL: "接続先URLが正しくありません"
        case .server(let message): message
        }
    }
}

enum APIClient {
    static func upload(_ path: String, fileURL: URL, teamId: UUID) async throws -> Attachment {
        guard let url = URL(string: "\(SupabaseConfig.baseURL)\(path)") else { throw APIClientError.invalidURL }
        let access = fileURL.startAccessingSecurityScopedResource()
        defer { if access { fileURL.stopAccessingSecurityScopedResource() } }
        let data = try Data(contentsOf: fileURL)
        let boundary = "Boundary-\(UUID().uuidString)"
        var body = Data()
        func append(_ value: String) { body.append(Data(value.utf8)) }
        append("--\(boundary)\r\nContent-Disposition: form-data; name=\"teamId\"\r\n\r\n\(teamId.uuidString.lowercased())\r\n")
        append("--\(boundary)\r\nContent-Disposition: form-data; name=\"file\"; filename=\"\(fileURL.lastPathComponent)\"\r\n")
        append("Content-Type: \(mimeType(for: fileURL.pathExtension))\r\n\r\n")
        body.append(data)
        append("\r\n--\(boundary)--\r\n")
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("Bearer \((try await supabase.auth.session).accessToken)", forHTTPHeaderField: "Authorization")
        request.setValue("multipart/form-data; boundary=\(boundary)", forHTTPHeaderField: "Content-Type")
        request.httpBody = body
        let (responseData, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            let message = (try? JSONDecoder().decode(APIErrorBody.self, from: responseData).error) ?? "アップロードに失敗しました"
            throw APIClientError.server(message)
        }
        struct UploadResponse: Decodable { let file: Attachment }
        return try JSONDecoder().decode(UploadResponse.self, from: responseData).file
    }

    private static func mimeType(for ext: String) -> String {
        switch ext.lowercased() {
        case "jpg", "jpeg": "image/jpeg"; case "png": "image/png"; case "gif": "image/gif"
        case "webp": "image/webp"; case "pdf": "application/pdf"; case "csv": "text/csv"
        case "txt": "text/plain"; case "zip": "application/zip"
        case "doc": "application/msword"; case "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        case "xls": "application/vnd.ms-excel"; case "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        case "ppt": "application/vnd.ms-powerpoint"; case "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation"
        default: "application/octet-stream"
        }
    }

    static func send<Body: Encodable, Response: Decodable>(
        _ path: String,
        method: String,
        body: Body?
    ) async throws -> Response {
        guard let url = URL(string: "\(SupabaseConfig.baseURL)\(path)") else {
            throw APIClientError.invalidURL
        }
        let session = try await supabase.auth.session
        var request = URLRequest(url: url)
        request.httpMethod = method
        request.setValue("Bearer \(session.accessToken)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let body { request.httpBody = try JSONEncoder().encode(body) }

        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse else {
            throw APIClientError.server("サーバーから正しい応答がありませんでした")
        }
        guard (200..<300).contains(http.statusCode) else {
            let message = (try? JSONDecoder().decode(APIErrorBody.self, from: data).error)
                ?? "処理に失敗しました（\(http.statusCode)）"
            throw APIClientError.server(message)
        }
        return try JSONDecoder().decode(Response.self, from: data)
    }
}

extension Notification.Name {
    static let teamsDidChange = Notification.Name("teamsDidChange")
}
