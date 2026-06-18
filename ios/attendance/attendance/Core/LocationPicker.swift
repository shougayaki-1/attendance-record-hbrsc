import SwiftUI
import MapKit
import CoreLocation
import Combine

struct LocationValue: Hashable {
    var name: String
    var address: String
    var latitude: Double?
    var longitude: Double?
    var externalURL: String

    var coordinate: CLLocationCoordinate2D? {
        guard let latitude, let longitude else { return nil }
        return CLLocationCoordinate2D(latitude: latitude, longitude: longitude)
    }
}

@MainActor
private final class LocationSearchModel: ObservableObject {
    struct Result: Identifiable {
        let id = UUID()
        let item: MKMapItem
    }
    @Published var results: [Result] = []

    func search(_ text: String) async {
        guard !text.trimmingCharacters(in: .whitespaces).isEmpty else { results = []; return }
        let request = MKLocalSearch.Request()
        request.naturalLanguageQuery = text
        results = ((try? await MKLocalSearch(request: request).start().mapItems) ?? []).map(Result.init)
    }
}

struct LocationPickerSheet: View {
    @Binding var value: LocationValue
    @Environment(\.dismiss) private var dismiss
    @StateObject private var searchModel = LocationSearchModel()
    @State private var query = ""
    @State private var camera: MapCameraPosition = .automatic

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                HStack {
                    Image(systemName: "magnifyingglass").foregroundStyle(.secondary)
                    TextField("施設名・住所を検索", text: $query)
                        .submitLabel(.search)
                        .onSubmit { Task { await searchModel.search(query) } }
                }
                .padding(12).background(.thinMaterial)

                if !searchModel.results.isEmpty {
                    List(searchModel.results.prefix(5)) { result in
                        Button { select(result.item) } label: {
                            VStack(alignment: .leading) {
                                Text(result.item.name ?? "場所")
                                Text(result.item.placemark.title ?? "").font(.caption).foregroundStyle(.secondary)
                            }
                        }
                    }.frame(maxHeight: 220)
                }

                MapReader { proxy in
                    Map(position: $camera) {
                        if let coordinate = value.coordinate { Marker(value.name.isEmpty ? "選択地点" : value.name, coordinate: coordinate) }
                    }
                    .mapControls { MapUserLocationButton(); MapCompass() }
                    .onTapGesture { point in
                        guard let coordinate = proxy.convert(point, from: .local) else { return }
                        value.latitude = coordinate.latitude
                        value.longitude = coordinate.longitude
                        Task { await reverseGeocode(coordinate) }
                    }
                }
                .overlay(alignment: .bottom) {
                    Text("地図をタップしてピンを移動できます")
                        .font(.caption).padding(8).background(.ultraThinMaterial, in: Capsule()).padding()
                }
            }
            .navigationTitle("場所を選択")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("キャンセル") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("決定") { dismiss() }.disabled(value.coordinate == nil) }
            }
            .onAppear {
                if let coordinate = value.coordinate {
                    camera = .region(MKCoordinateRegion(center: coordinate, span: .init(latitudeDelta: 0.015, longitudeDelta: 0.015)))
                }
            }
        }
    }

    private func select(_ item: MKMapItem) {
        let coordinate = item.placemark.coordinate
        value.name = item.name ?? value.name
        value.address = item.placemark.title ?? ""
        value.latitude = coordinate.latitude
        value.longitude = coordinate.longitude
        camera = .region(MKCoordinateRegion(center: coordinate, span: .init(latitudeDelta: 0.01, longitudeDelta: 0.01)))
        searchModel.results = []
    }

    private func reverseGeocode(_ coordinate: CLLocationCoordinate2D) async {
        guard let placemark = try? await CLGeocoder().reverseGeocodeLocation(CLLocation(latitude: coordinate.latitude, longitude: coordinate.longitude)).first else { return }
        let parts = [placemark.administrativeArea, placemark.locality, placemark.thoroughfare, placemark.subThoroughfare].compactMap { $0 }
        value.address = parts.joined()
        if value.name.isEmpty { value.name = placemark.name ?? value.address }
    }
}

struct LocationPreview: View {
    let value: LocationValue
    var body: some View {
        if let coordinate = value.coordinate {
            Map(initialPosition: .region(MKCoordinateRegion(center: coordinate, span: .init(latitudeDelta: 0.01, longitudeDelta: 0.01)))) {
                Marker(value.name, coordinate: coordinate)
            }
            .frame(height: 150).clipShape(RoundedRectangle(cornerRadius: 12)).allowsHitTesting(false)
            Button("地図で開く") {
                MKMapItem(placemark: MKPlacemark(coordinate: coordinate)).openInMaps(
                    launchOptions: [MKLaunchOptionsMapCenterKey: NSValue(mkCoordinate: coordinate)]
                )
            }
        }
    }
}
