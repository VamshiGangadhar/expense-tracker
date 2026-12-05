import Foundation
import UniformTypeIdentifiers
import WebKit

final class WebsiteSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "mytracker"
    static let homeURL = URL(string: "\(scheme)://localhost/")!

    private let websiteDirectory = Bundle.main.bundleURL
        .appendingPathComponent("out", isDirectory: true)
        .standardizedFileURL

    static func isLocalURL(_ url: URL) -> Bool {
        url.scheme == scheme && url.host == homeURL.host && url.port == nil
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, Self.isLocalURL(url) else {
            task.didFailWithError(URLError(.badURL))
            return
        }

        let path = url.path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        var filePath = path.isEmpty ? "index.html" : path
        if (filePath as NSString).pathExtension.isEmpty {
            filePath += ".html"
        }

        var file = websiteDirectory.appendingPathComponent(filePath).standardizedFileURL
        var status = 200
        if !file.path.hasPrefix(websiteDirectory.path + "/") || !FileManager.default.fileExists(atPath: file.path) {
            file = websiteDirectory.appendingPathComponent("404.html")
            status = 404
        }

        guard let data = try? Data(contentsOf: file, options: .mappedIfSafe),
              let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: [
                  "Content-Type": contentType(for: file.pathExtension),
                  "Content-Length": String(data.count),
              ]) else {
            task.didFailWithError(URLError(.cannotOpenFile))
            return
        }

        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}

    private func contentType(for fileExtension: String) -> String {
        switch fileExtension {
        case "html": return "text/html; charset=utf-8"
        case "txt": return "text/plain; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "js": return "text/javascript; charset=utf-8"
        default: return UTType(filenameExtension: fileExtension)?.preferredMIMEType ?? "application/octet-stream"
        }
    }
}
