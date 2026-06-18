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
