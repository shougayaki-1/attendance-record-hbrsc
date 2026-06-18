import SwiftUI
import Combine
import Supabase
import PhotosUI
import UIKit

/// プロフィール編集（表示名）。profiles を直叩き更新（RLS manage_profiles）。
struct ProfileEditView: View {
    let profile: Profile
    var onSaved: () -> Void
    @Environment(\.dismiss) private var dismiss

    @State private var name = ""
    @State private var avatarURL: String?
    @State private var selectedPhoto: PhotosPickerItem?
    @State private var selectedImageData: Data?
    @State private var saving = false
    @State private var errorMessage: String?

    var body: some View {
        Form {
            Section("プロフィール画像") {
                HStack {
                    Spacer()
                    Group {
                        if let selectedImageData, let image = UIImage(data: selectedImageData) {
                            Image(uiImage: image).resizable().scaledToFill()
                        } else if let avatarURL, let url = URL(string: avatarURL) {
                            AsyncImage(url: url) { image in image.resizable().scaledToFill() }
                                placeholder: { ProgressView() }
                        } else {
                            Image(systemName: "person.crop.circle.fill")
                                .resizable().foregroundStyle(.secondary)
                        }
                    }
                    .frame(width: 96, height: 96).clipShape(Circle())
                    Spacer()
                }
                PhotosPicker(selection: $selectedPhoto, matching: .images) {
                    Label("写真を選択", systemImage: "photo")
                }
                if avatarURL != nil || selectedImageData != nil {
                    Button("画像を削除", role: .destructive) {
                        avatarURL = nil
                        selectedImageData = nil
                        selectedPhoto = nil
                    }
                }
            }
            Section("表示名") {
                TextField("名前", text: $name)
            }
        }
        .navigationTitle("プロフィール編集")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .confirmationAction) {
                Button("保存") { Task { await save() } }
                    .disabled(name.trimmingCharacters(in: .whitespaces).isEmpty || saving)
            }
        }
        .onAppear {
            name = profile.name ?? ""
            avatarURL = profile.avatarURL
        }
        .onChange(of: selectedPhoto) { _, item in
            Task { selectedImageData = try? await item?.loadTransferable(type: Data.self) }
        }
        .alert("エラー", isPresented: .constant(errorMessage != nil)) {
            Button("OK") { errorMessage = nil }
        } message: { Text(errorMessage ?? "") }
    }

    private func save() async {
        saving = true
        defer { saving = false }
        do {
            var nextAvatarURL = avatarURL
            if let selectedImageData,
               let image = UIImage(data: selectedImageData),
               let jpeg = image.jpegData(compressionQuality: 0.82) {
                guard jpeg.count <= 5 * 1024 * 1024 else {
                    errorMessage = "画像は5MB以下にしてください"
                    return
                }
                let path = "avatars/\(profile.id.uuidString.lowercased())-\(UUID().uuidString).jpg"
                try await supabase.storage.from("images").upload(
                    path, data: jpeg,
                    options: FileOptions(cacheControl: "3600", contentType: "image/jpeg", upsert: false)
                )
                nextAvatarURL = try supabase.storage.from("images").getPublicURL(path: path).absoluteString
            }
            try await supabase.from("profiles")
                .update([
                    "name": name.trimmingCharacters(in: .whitespaces),
                    "avatar_url": nextAvatarURL
                ])
                .eq("id", value: profile.id)
                .execute()
            if let oldURL = profile.avatarURL, oldURL != nextAvatarURL,
               let range = oldURL.range(of: "/images/") {
                let oldPath = String(oldURL[range.upperBound...])
                try? await supabase.storage.from("images").remove(paths: [oldPath])
            }
            onSaved()
            dismiss()
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}
