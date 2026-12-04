import AppKit
import Foundation
import WebKit
import Sparkle

private let appDisplayName = Bundle.main.object(forInfoDictionaryKey: "CFBundleDisplayName") as? String ?? "To Writing Studio"
private let defaultPortRange: ClosedRange<UInt16> = 43917...43917

final class LocalWebServer {
    let rootURL: URL
    let port: UInt16
    private let listenFD: Int32
    private let acceptQueue = DispatchQueue(label: "com.towritingstudio.server.accept")
    private let clientQueue = DispatchQueue(label: "com.towritingstudio.server.client", attributes: .concurrent)
    private var stopped = false

    private static let mimeTypes: [String: String] = [
        "html": "text/html; charset=utf-8",
        "htm": "text/html; charset=utf-8",
        "js": "application/javascript; charset=utf-8",
        "mjs": "application/javascript; charset=utf-8",
        "css": "text/css; charset=utf-8",
        "json": "application/json; charset=utf-8",
        "webmanifest": "application/manifest+json; charset=utf-8",
        "svg": "image/svg+xml",
        "png": "image/png",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
        "webp": "image/webp",
        "ico": "image/x-icon",
        "woff2": "font/woff2",
        "woff": "font/woff",
        "ttf": "font/ttf",
        "otf": "font/otf",
        "gz": "application/gzip",
        "txt": "text/plain; charset=utf-8",
        "md": "text/markdown; charset=utf-8"
    ]

    init(rootURL: URL) throws {
        self.rootURL = rootURL.standardizedFileURL

        var boundFD: Int32 = -1
        var boundPort: UInt16 = 0

        for candidate in defaultPortRange {
            let fd = Darwin.socket(AF_INET, SOCK_STREAM, 0)
            if fd < 0 { continue }

            var yes: Int32 = 1
            setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &yes, socklen_t(MemoryLayout<Int32>.size))

            var addr = sockaddr_in()
            addr.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
            addr.sin_family = sa_family_t(AF_INET)
            addr.sin_port = candidate.bigEndian
            addr.sin_addr = in_addr(s_addr: inet_addr("127.0.0.1"))

            let result = withUnsafePointer(to: &addr) { ptr -> Int32 in
                ptr.withMemoryRebound(to: sockaddr.self, capacity: 1) { sockPtr in
                    Darwin.bind(fd, sockPtr, socklen_t(MemoryLayout<sockaddr_in>.size))
                }
            }

            if result == 0 && Darwin.listen(fd, 128) == 0 {
                boundFD = fd
                boundPort = candidate
                break
            }
            Darwin.close(fd)
        }

        guard boundFD >= 0 else {
            throw NSError(
                domain: "LocalWebServer",
                code: 1,
                userInfo: [NSLocalizedDescriptionKey: "无法绑定本地端口 (127.0.0.1)"]
            )
        }

        self.listenFD = boundFD
        self.port = boundPort
        startAccepting()
    }

    func stop() {
        stopped = true
        Darwin.close(listenFD)
    }

    private func startAccepting() {
        acceptQueue.async { [weak self] in
            guard let self else { return }
            while !self.stopped {
                var clientAddr = sockaddr_in()
                var addrLen = socklen_t(MemoryLayout<sockaddr_in>.size)
                let clientFD = withUnsafeMutablePointer(to: &clientAddr) { ptr -> Int32 in
                    ptr.withMemoryRebound(to: sockaddr.self, capacity: 1) { sockPtr in
                        Darwin.accept(self.listenFD, sockPtr, &addrLen)
                    }
                }
                if clientFD < 0 {
                    if self.stopped { break }
                    continue
                }
                self.clientQueue.async {
                    self.handleClient(clientFD)
                }
            }
        }
    }

    private func handleClient(_ fd: Int32) {
        defer { Darwin.close(fd) }

        var nosigpipe: Int32 = 1
        setsockopt(fd, SOL_SOCKET, SO_NOSIGPIPE, &nosigpipe, socklen_t(MemoryLayout<Int32>.size))

        var buffer = [UInt8](repeating: 0, count: 16384)
        var requestData = Data()
        while requestData.count < 65536 {
            let n = Darwin.read(fd, &buffer, buffer.count)
            if n <= 0 { break }
            requestData.append(buffer, count: n)
            if requestData.range(of: Data("\r\n\r\n".utf8)) != nil { break }
        }

        guard let headerText = String(data: requestData, encoding: .utf8),
              let firstLine = headerText.components(separatedBy: "\r\n").first else {
            sendResponse(fd: fd, status: "400 Bad Request", contentType: "text/plain; charset=utf-8", body: Data("Bad Request".utf8))
            return
        }

        let parts = firstLine.split(separator: " ")
        guard parts.count >= 2 else {
            sendResponse(fd: fd, status: "400 Bad Request", contentType: "text/plain; charset=utf-8", body: Data("Bad Request".utf8))
            return
        }

        let method = String(parts[0]).uppercased()
        guard method == "GET" || method == "HEAD" else {
            sendResponse(fd: fd, status: "405 Method Not Allowed", contentType: "text/plain; charset=utf-8", body: Data("Method Not Allowed".utf8))
            return
        }

        let rawTarget = String(parts[1])
        let pathOnly = rawTarget.split(separator: "?", maxSplits: 1, omittingEmptySubsequences: false).first.map(String.init) ?? "/"
        let decodedPath = pathOnly.removingPercentEncoding ?? pathOnly

        if decodedPath == "/sw.js" {
            // Desktop app already bundles every file locally; keep SW as a harmless no-op so updates never stick in cache.
            let stub = Data("self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',()=>self.clients.claim());\n".utf8)
            sendResponse(fd: fd, status: "200 OK", contentType: "application/javascript; charset=utf-8", body: stub, headOnly: method == "HEAD")
            return
        }

        let relativePath: String
        if decodedPath == "/" || decodedPath.isEmpty {
            relativePath = "desktop.html"
        } else {
            relativePath = decodedPath.hasPrefix("/") ? String(decodedPath.dropFirst()) : decodedPath
        }

        let targetURL = rootURL.appendingPathComponent(relativePath).standardizedFileURL
        let rootPrefix = rootURL.path.hasSuffix("/") ? rootURL.path : rootURL.path + "/"
        guard targetURL.path == rootURL.path || targetURL.path.hasPrefix(rootPrefix) else {
            sendResponse(fd: fd, status: "403 Forbidden", contentType: "text/plain; charset=utf-8", body: Data("Forbidden".utf8))
            return
        }

        var isDir: ObjCBool = false
        var fileURL = targetURL
        if FileManager.default.fileExists(atPath: fileURL.path, isDirectory: &isDir), isDir.boolValue {
            fileURL = fileURL.appendingPathComponent("index.html")
        }

        guard let data = try? Data(contentsOf: fileURL) else {
            sendResponse(fd: fd, status: "404 Not Found", contentType: "text/plain; charset=utf-8", body: Data("Not Found".utf8), headOnly: method == "HEAD")
            return
        }

        let ext = fileURL.pathExtension.lowercased()
        let contentType = Self.mimeTypes[ext] ?? "application/octet-stream"
        sendResponse(fd: fd, status: "200 OK", contentType: contentType, body: data, headOnly: method == "HEAD")
    }

    private func sendResponse(fd: Int32, status: String, contentType: String, body: Data, headOnly: Bool = false) {
        let headers = [
            "HTTP/1.1 \(status)",
            "Content-Type: \(contentType)",
            "Content-Length: \(body.count)",
            "Cache-Control: no-cache",
            "Connection: close",
            "",
            ""
        ].joined(separator: "\r\n")

        writeAll(fd: fd, data: Data(headers.utf8))
        if !headOnly && !body.isEmpty {
            writeAll(fd: fd, data: body)
        }
    }

    private func writeAll(fd: Int32, data: Data) {
        data.withUnsafeBytes { rawBuf in
            guard let base = rawBuf.baseAddress else { return }
            var totalSent = 0
            while totalSent < data.count {
                let sent = Darwin.write(fd, base.advanced(by: totalSent), data.count - totalSent)
                if sent <= 0 { break }
                totalSent += sent
            }
        }
    }
}

private final class AccountBridge: NSObject, WKScriptMessageHandlerWithReply, URLSessionTaskDelegate {
    private let localOrigin: URL
    private let server = "https://to-account-production.up.railway.app"
    private let methods: [String: Set<String>] = [
        "/v1/health": ["GET"], "/v1/login": ["POST"], "/v1/register": ["POST"],
        "/v1/token/refresh": ["POST"], "/v1/me": ["GET", "PATCH"],
        "/v1/sessions": ["GET"], "/v1/logout": ["POST"], "/v1/logout-all": ["POST"],
        "/v1/password": ["POST"], "/v1/invites": ["GET", "POST"],
        "/v1/workspace": ["GET", "POST"], "/v1/vault": ["GET", "POST"]
    ]
    private lazy var session: URLSession = {
        let config = URLSessionConfiguration.ephemeral
        config.httpShouldSetCookies = false
        return URLSession(configuration: config, delegate: self, delegateQueue: nil)
    }()

    init(localOrigin: URL) {
        self.localOrigin = localOrigin
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, let origin = message.frameInfo.request.url,
              origin.scheme == localOrigin.scheme, origin.host == localOrigin.host, origin.port == localOrigin.port,
              let payload = message.body as? [String: Any], let path = payload["path"] as? String,
              let method = payload["method"] as? String else {
            replyHandler(nil, "账号请求来源无效")
            return
        }
        let sessionDelete = method == "DELETE" &&
            path.range(of: #"^/v1/sessions/[A-Za-z0-9_-]+$"#, options: .regularExpression) != nil
        let backupRead = method == "GET" &&
            path.range(of: #"^/v1/workspace/[1-9][0-9]{0,15}$"#, options: .regularExpression) != nil
        guard methods[path]?.contains(method) == true || sessionDelete || backupRead, let url = URL(string: server + path) else {
            replyHandler(nil, "账号请求地址无效")
            return
        }
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 30)
        request.httpMethod = method
        if let body = payload["body"] as? String {
            let maximum = path == "/v1/workspace" ? 12 * 1024 * 1024 + 4096 : 262144
            guard body.utf8.count <= maximum, method == "POST" || method == "PATCH" else {
                replyHandler(nil, "账号请求内容无效")
                return
            }
            request.httpBody = Data(body.utf8)
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        if let token = payload["token"] as? String, !token.isEmpty {
            request.setValue("Bearer " + token, forHTTPHeaderField: "Authorization")
        }
        session.dataTask(with: request) { data, response, error in
            guard error == nil, let http = response as? HTTPURLResponse,
                  let data, let body = String(data: data, encoding: .utf8) else {
                replyHandler(nil, "账号服务器暂时连不上")
                return
            }
            replyHandler(["status": http.statusCode, "body": body], nil)
        }.resume()
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

final class StudioAppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, WKScriptMessageHandlerWithReply {
    private lazy var updater = SPUStandardUpdaterController(startingUpdater: true, updaterDelegate: nil, userDriverDelegate: nil)
    private var window: NSWindow!
    private var webView: WKWebView!
    private var server: LocalWebServer?
    private var baseURL: URL!
    private var activeDownloads: [ObjectIdentifier: WKDownload] = [:]

    func applicationDidFinishLaunching(_ notification: Notification) {
        setupMenus()

        guard let webRoot = Bundle.main.resourceURL?.appendingPathComponent("web"),
              FileManager.default.fileExists(atPath: webRoot.path) else {
            showFatalError("找不到内置网页资源目录（Resources/web）。")
            return
        }

        do {
            let srv = try LocalWebServer(rootURL: webRoot)
            self.server = srv
            self.baseURL = URL(string: "http://127.0.0.1:\(srv.port)/")!
        } catch {
            showFatalError("无法打开原有的本机工作台。请先退出所有正在运行的 \(appDisplayName)，再打开新版。")
            return
        }

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.userContentController.addScriptMessageHandler(AccountBridge(localOrigin: baseURL), contentWorld: .page, name: "toAccount")
        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "toUpdate")
        config.preferences.setValue(true, forKey: "developerExtrasEnabled")

        let contentRect = NSRect(x: 0, y: 0, width: 1360, height: 860)
        window = NSWindow(
            contentRect: contentRect,
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        window.title = appDisplayName
        window.minSize = NSSize(width: 900, height: 620)
        window.center()
        window.setFrameAutosaveName("ToWritingStudioMainWindow")
        window.delegate = self

        webView = WKWebView(frame: contentRect, configuration: config)
        webView.autoresizingMask = [.width, .height]
        webView.navigationDelegate = self
        webView.uiDelegate = self
        if #available(macOS 13.3, *) {
            webView.isInspectable = true
        }

        window.contentView = webView
        window.makeKeyAndOrderFront(nil)
        if updater.updater.automaticallyChecksForUpdates && updater.updater.canCheckForUpdates {
            updater.updater.checkForUpdatesInBackground()
        }
        NSApp.activate(ignoringOtherApps: true)

        loadStudioPage("desktop.html")
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if !flag {
            window?.makeKeyAndOrderFront(nil)
        }
        return true
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        true
    }

    func applicationWillTerminate(_ notification: Notification) {
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "toUpdate", contentWorld: .page)
        server?.stop()
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.name == "toUpdate", message.frameInfo.isMainFrame,
              let source = message.frameInfo.request.url,
              source.scheme == baseURL.scheme, source.host == baseURL.host, source.port == baseURL.port,
              let action = message.body as? String else {
            replyHandler(nil, "更新请求来源无效")
            return
        }
        switch action {
        case "version":
            replyHandler(Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "", nil)
        case "check":
            guard updater.updater.canCheckForUpdates else {
                replyHandler(nil, "更新检查正在运行，请查看更新窗口")
                return
            }
            updater.checkForUpdates(nil)
            replyHandler(true, nil)
        default:
            replyHandler(nil, "更新请求无效")
        }
    }

    private func loadStudioPage(_ page: String) {
        let url = baseURL.appendingPathComponent(page)
        webView.load(URLRequest(url: url))
    }

    private func showFatalError(_ message: String) {
        let alert = NSAlert()
        alert.alertStyle = .critical
        alert.messageText = "\(appDisplayName) 启动失败"
        alert.informativeText = message
        alert.addButton(withTitle: "退出")
        alert.runModal()
        NSApp.terminate(nil)
    }

    // MARK: - Menu Bar

    private func setupMenus() {
        let mainMenu = NSMenu()

        let appMenuItem = NSMenuItem()
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "关于 \(appDisplayName)", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        let updateItem = appMenu.addItem(withTitle: "检查更新…", action: #selector(SPUStandardUpdaterController.checkForUpdates(_:)), keyEquivalent: "")
        updateItem.target = updater
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "隐藏 \(appDisplayName)", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        let hideOthers = appMenu.addItem(withTitle: "隐藏其他", action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h")
        hideOthers.keyEquivalentModifierMask = [.command, .option]
        appMenu.addItem(withTitle: "全部显示", action: #selector(NSApplication.unhideAllApplications(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "退出 \(appDisplayName)", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appMenuItem.submenu = appMenu
        mainMenu.addItem(appMenuItem)

        let editMenuItem = NSMenuItem()
        let editMenu = NSMenu(title: "编辑")
        editMenu.addItem(withTitle: "撤销", action: Selector(("undo:")), keyEquivalent: "z")
        let redoItem = editMenu.addItem(withTitle: "重做", action: Selector(("redo:")), keyEquivalent: "z")
        redoItem.keyEquivalentModifierMask = [.command, .shift]
        editMenu.addItem(.separator())
        editMenu.addItem(withTitle: "剪切", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        editMenu.addItem(withTitle: "拷贝", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        editMenu.addItem(withTitle: "粘贴", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        editMenu.addItem(withTitle: "全选", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editMenuItem.submenu = editMenu
        mainMenu.addItem(editMenuItem)

        let viewMenuItem = NSMenuItem()
        let viewMenu = NSMenu(title: "显示")
        viewMenu.addItem(withTitle: "刷新页面", action: #selector(reloadPage), keyEquivalent: "r")
        viewMenu.addItem(withTitle: "回到工作台", action: #selector(goDesktop), keyEquivalent: "1")
        viewMenu.addItem(withTitle: "打开欢迎页", action: #selector(goWelcome), keyEquivalent: "2")
        viewMenu.addItem(.separator())
        viewMenu.addItem(withTitle: "放大", action: #selector(zoomIn), keyEquivalent: "=")
        viewMenu.addItem(withTitle: "缩小", action: #selector(zoomOut), keyEquivalent: "-")
        viewMenu.addItem(withTitle: "实际大小", action: #selector(zoomReset), keyEquivalent: "0")
        viewMenu.addItem(.separator())
        let fullScreen = viewMenu.addItem(withTitle: "进入全屏幕", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
        fullScreen.keyEquivalentModifierMask = [.command, .control]
        viewMenuItem.submenu = viewMenu
        mainMenu.addItem(viewMenuItem)

        let windowMenuItem = NSMenuItem()
        let windowMenu = NSMenu(title: "窗口")
        windowMenu.addItem(withTitle: "最小化", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        windowMenu.addItem(withTitle: "关闭窗口", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        windowMenuItem.submenu = windowMenu
        mainMenu.addItem(windowMenuItem)

        NSApp.mainMenu = mainMenu
        NSApp.windowsMenu = windowMenu
    }

    @objc private func reloadPage() { webView?.reload() }
    @objc private func goDesktop() { loadStudioPage("desktop.html") }
    @objc private func goWelcome() { loadStudioPage("index.html") }
    @objc private func zoomIn() { webView.pageZoom = min(2.0, webView.pageZoom + 0.1) }
    @objc private func zoomOut() { webView.pageZoom = max(0.6, webView.pageZoom - 0.1) }
    @objc private func zoomReset() { webView.pageZoom = 1.0 }

    // MARK: - WKNavigationDelegate

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if navigationAction.shouldPerformDownload {
            decisionHandler(.download)
            return
        }

        if let url = navigationAction.request.url {
            if url.scheme == "blob" || url.scheme == "data" {
                decisionHandler(.allow)
                return
            }
            if navigationAction.navigationType == .linkActivated,
               let host = url.host, host != "127.0.0.1" && host != "localhost" {
                NSWorkspace.shared.open(url)
                decisionHandler(.cancel)
                return
            }
        }

        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        if navigationResponse.canShowMIMEType {
            decisionHandler(.allow)
        } else {
            decisionHandler(.download)
        }
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
        activeDownloads[ObjectIdentifier(download)] = download
    }

    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = self
        activeDownloads[ObjectIdentifier(download)] = download
    }

    // MARK: - WKDownloadDelegate

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let panel = NSSavePanel()
        panel.nameFieldStringValue = suggestedFilename.isEmpty ? "export" : suggestedFilename
        panel.canCreateDirectories = true
        panel.beginSheetModal(for: window) { result in
            completionHandler(result == .OK ? panel.url : nil)
        }
    }

    func downloadDidFinish(_ download: WKDownload) {
        activeDownloads.removeValue(forKey: ObjectIdentifier(download))
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        activeDownloads.removeValue(forKey: ObjectIdentifier(download))
    }

    // MARK: - WKUIDelegate

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url {
            if let host = url.host, host == "127.0.0.1" || host == "localhost" {
                webView.load(navigationAction.request)
            } else {
                NSWorkspace.shared.open(url)
            }
        }
        return nil
    }

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = parameters.allowsDirectories
        panel.canChooseFiles = true
        panel.beginSheetModal(for: window) { result in
            completionHandler(result == .OK ? panel.urls : nil)
        }
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let alert = NSAlert()
        alert.messageText = appDisplayName
        alert.informativeText = message
        alert.addButton(withTitle: "好")
        alert.beginSheetModal(for: window) { _ in completionHandler() }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = NSAlert()
        alert.messageText = appDisplayName
        alert.informativeText = message
        alert.addButton(withTitle: "确定")
        alert.addButton(withTitle: "取消")
        alert.beginSheetModal(for: window) { response in
            completionHandler(response == .alertFirstButtonReturn)
        }
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        let alert = NSAlert()
        alert.messageText = appDisplayName
        alert.informativeText = prompt
        alert.addButton(withTitle: "确定")
        alert.addButton(withTitle: "取消")

        let input = NSTextField(frame: NSRect(x: 0, y: 0, width: 320, height: 24))
        input.stringValue = defaultText ?? ""
        alert.accessoryView = input
        alert.window.initialFirstResponder = input

        alert.beginSheetModal(for: window) { response in
            completionHandler(response == .alertFirstButtonReturn ? input.stringValue : nil)
        }
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.regular)
let delegate = StudioAppDelegate()
app.delegate = delegate
app.run()
