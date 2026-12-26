import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let w = UIWindow(windowScene: scene)
        w.rootViewController = MainController()
        w.makeKeyAndVisible()
        window = w
    }
}

/// The save file. One spare copy from the previous launch is kept beside it.
final class Store {
    private let file: URL, spare: URL, damaged: URL
    private let queue = DispatchQueue(label: "store")
    init() {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        file = dir.appendingPathComponent("characters.json")
        spare = dir.appendingPathComponent("characters-previous.json")
        damaged = dir.appendingPathComponent("characters-damaged.json")
        if let d = try? Data(contentsOf: file), (try? JSONSerialization.jsonObject(with: d)) != nil { try? d.write(to: spare, options: .atomic) }
    }
    func read() -> Data { queue.sync { (try? Data(contentsOf: file)) ?? Data() } }
    /// Returns false when the file could not be written. Synchronous, so nothing is lost if iOS closes the app.
    func write(_ s: String) -> Bool { queue.sync { (try? Data(s.utf8).write(to: file, options: .atomic)) != nil } }
    func keepDamaged() { queue.sync { try? read0().write(to: damaged, options: .atomic) } }
    private func read0() -> Data { (try? Data(contentsOf: file)) ?? Data() }
}

/// Serves the bundled files. Nothing is ever fetched from the network.
final class BundleFiles: NSObject, WKURLSchemeHandler {
    private let root = Bundle.main.resourceURL!.appendingPathComponent("www").standardizedFileURL
    private let store: Store
    private let types = ["html": "text/html", "js": "text/javascript", "css": "text/css", "json": "application/json", "png": "image/png", "txt": "text/plain", "webmanifest": "application/manifest+json"]
    init(store: Store) { self.store = store }
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let url = task.request.url!
        let path = url.path.isEmpty || url.path == "/" ? "index.html" : String(url.path.dropFirst())
        let target = root.appendingPathComponent(path).standardizedFileURL
        var body: Data?
        if path == "state.json" { body = store.read() }
        else if target.path.hasPrefix(root.path + "/") { body = try? Data(contentsOf: target) }
        let type = types[target.pathExtension] ?? "application/octet-stream"
        let head = ["Content-Type": type + (type.hasPrefix("image") ? "" : "; charset=utf-8"), "Content-Length": "\(body?.count ?? 0)", "Cache-Control": "no-store"]
        task.didReceive(HTTPURLResponse(url: url, statusCode: body == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: head)!)
        task.didReceive(body ?? Data())
        task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

/// Avoids a retain cycle between the web view and the controller.
final class WeakHandler: NSObject, WKScriptMessageHandler {
    weak var target: MainController?
    init(_ t: MainController) { target = t }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { target?.receive(m) }
}

final class MainController: UIViewController, WKNavigationDelegate, WKUIDelegate {
    private let store = Store()
    private var web: WKWebView!
    private var light = false
    private var warned = false
    private let home = URL(string: "spellbook://app/index.html")!
    override var preferredStatusBarStyle: UIStatusBarStyle { light ? .darkContent : .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        let c = WKWebViewConfiguration()
        c.setURLSchemeHandler(BundleFiles(store: store), forURLScheme: "spellbook")
        c.userContentController.add(WeakHandler(self), name: "spellbook")
        web = WKWebView(frame: view.bounds, configuration: c)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = false
        web.isOpaque = false
        web.allowsLinkPreview = false
        web.navigationDelegate = self
        web.uiDelegate = self
        paint()
        view.addSubview(web)
        web.load(URLRequest(url: home))
    }
    private func paint() {
        let color = light ? UIColor(white: 0.98, alpha: 1) : UIColor(white: 0.19, alpha: 1)
        view.backgroundColor = color
        web.backgroundColor = color
        overrideUserInterfaceStyle = light ? .light : .dark
        setNeedsStatusBarAppearanceUpdate()
    }
    func receive(_ m: WKScriptMessage) {
        guard let b = m.body as? [String: Any], let type = b["type"] as? String else { return }
        switch type {
        case "save":
            if let s = b["data"] as? String, !store.write(s), !warned {
                warned = true
                let a = UIAlertController(title: "Could not save", message: "Your latest changes are not saved. Check that this device has free storage.", preferredStyle: .alert)
                a.addAction(UIAlertAction(title: "OK", style: .default))
                present(a, animated: true)
            }
        case "damaged": store.keepDamaged()
        case "theme": light = b["light"] as? Bool ?? false; paint()
        case "export":
            guard let s = b["data"] as? String, let name = b["name"] as? String else { return }
            let url = FileManager.default.temporaryDirectory.appendingPathComponent((name as NSString).lastPathComponent)
            guard (try? Data(s.utf8).write(to: url, options: .atomic)) != nil else { return }
            let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = view
            sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
            sheet.popoverPresentationController?.permittedArrowDirections = []
            present(sheet, animated: true)
        default: break
        }
    }
    // Links such as Archives of Nethys open in Safari.
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let u = a.request.url, u.scheme == "https" { UIApplication.shared.open(u) }
        return nil
    }
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(a.request.url?.scheme == "spellbook" || a.targetFrame == nil ? .allow : .cancel)
    }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.load(URLRequest(url: home)) }
}
