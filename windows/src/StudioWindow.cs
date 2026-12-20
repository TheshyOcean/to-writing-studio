using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace ToWritingStudio
{
    internal sealed class StudioWindow : Form
    {
        private const string LocalHost = "towritingstudio.invalid";
        private const string LandingPage = "https://" + LocalHost + "/desktop.html";
        private readonly string profile;
        private readonly WebView2 browser;
        private readonly WindowsUpdates updates;
        private readonly CancellationTokenSource updateLifetime = new CancellationTokenSource();
        private readonly System.Windows.Forms.Timer automaticUpdate = new System.Windows.Forms.Timer { Interval = 3500 };
        private int webRevision;
        private bool checkingUpdate;
        private bool manualUpdateRequested;

        internal StudioWindow(WindowsUpdates updates, string profile)
        {
            this.updates = updates;
            this.profile = profile;
            Text = "To Writing Studio";
            Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            AutoScaleMode = AutoScaleMode.Dpi;
            StartPosition = FormStartPosition.CenterScreen;
            MinimumSize = SizeFromClientSize(new Size(900, 620));
            Rectangle workArea = Screen.PrimaryScreen.WorkingArea;
            Size preferred = SizeFromClientSize(new Size(1360, 860));
            Size = new Size(Math.Min(preferred.Width, workArea.Width), Math.Min(preferred.Height, workArea.Height));
            BackColor = Color.FromArgb(30, 29, 37);
            browser = new WebView2
            {
                Dock = DockStyle.Fill,
                DefaultBackgroundColor = BackColor
            };
            Controls.Add(browser);
            Shown += OpenStudio;
            automaticUpdate.Tick += async (sender, args) =>
            {
                automaticUpdate.Stop();
                await CheckForUpdate(false);
            };
        }

        private async void OpenStudio(object sender, EventArgs args)
        {
            try
            {
                Directory.CreateDirectory(profile);
                CoreWebView2Environment environment = await CoreWebView2Environment.CreateAsync(null, profile);
                await browser.EnsureCoreWebView2Async(environment);
                if (IsDisposed) return;
                CoreWebView2 view = browser.CoreWebView2;
                var active = updates.ActiveWeb();
                webRevision = active.Item1;
                view.SetVirtualHostNameToFolderMapping(LocalHost, active.Item2, CoreWebView2HostResourceAccessKind.DenyCors);
                view.Settings.AreHostObjectsAllowed = false;
                view.Settings.IsWebMessageEnabled = true;
                view.Settings.IsStatusBarEnabled = false;
                view.Settings.IsPasswordAutosaveEnabled = false;
                view.NavigationStarting += (control, navigation) =>
                {
                    if (IsLocal(navigation.Uri))
                    {
                        var destination = new UriBuilder(navigation.Uri);
                        string path = (destination.Path ?? "").ToLowerInvariant();
                        if (path == "/" || path == "/index.html" || path == "/index.htm" || path.Length == 0)
                        {
                            // Welcome page is web-only; desktop Windows shell always stays on desktop.html.
                            navigation.Cancel = true;
                            destination.Path = "/desktop.html";
                            view.Navigate(destination.Uri.AbsoluteUri);
                        }
                        return;
                    }
                    navigation.Cancel = true;
                    if (navigation.IsUserInitiated) OpenLink(navigation.Uri);
                };
                view.FrameNavigationStarting += (control, navigation) => navigation.Cancel = !IsLocal(navigation.Uri);
                view.NewWindowRequested += (control, request) =>
                {
                    request.Handled = true;
                    if (!request.IsUserInitiated) return;
                    if (IsLocal(request.Uri))
                    {
                        var destination = new UriBuilder(request.Uri);
                        string path = (destination.Path ?? "").ToLowerInvariant();
                        if (path == "/" || path == "/index.html" || path == "/index.htm" || path.Length == 0)
                        {
                            destination.Path = "/desktop.html";
                        }
                        view.Navigate(destination.Uri.AbsoluteUri);
                    }
                    else OpenLink(request.Uri);
                };
                view.WebMessageReceived += async (control, message) =>
                {
                    if (!IsLocal(message.Source)) return;
                    string json = message.WebMessageAsJson;
                    string reply = await HandleUpdateMessage(json) ?? await AccountBridge.Reply(json);
                    if (reply != null && !IsDisposed && IsLocal(view.Source)) view.PostWebMessageAsJson(reply);
                };
                await view.AddScriptToExecuteOnDocumentCreatedAsync(AccountBridge.ReadScript());
                if (!IsDisposed)
                {
                    view.Navigate(LandingPage);
                    automaticUpdate.Start();
                }
            }
            catch (WebView2RuntimeNotFoundException)
            {
                if (IsDisposed) return;
                MessageBox.Show(this, "请安装 Microsoft Edge WebView2 Runtime，再打开 To 写作工作台。",
                    Text, MessageBoxButtons.OK, MessageBoxIcon.Information);
                Close();
            }
            catch (Exception error)
            {
                if (IsDisposed) return;
                MessageBox.Show(this, "工作台页面没有打开。\n\n" + error.Message,
                    Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
                Close();
            }
        }

        public sealed class UpdateMessage
        {
            public string Id { get; set; }
            public string Channel { get; set; }
            public string Action { get; set; }
        }

        private async Task<string> HandleUpdateMessage(string json)
        {
            if (json.Length > 512) return null;
            var serializer = new JavaScriptSerializer { MaxJsonLength = 512, RecursionLimit = 8 };
            UpdateMessage message;
            try { message = serializer.Deserialize<UpdateMessage>(json); }
            catch (ArgumentException) { return null; }
            catch (InvalidOperationException) { return null; }
            Guid id;
            if (message == null || message.Channel != "update" || !Guid.TryParseExact(message.Id, "D", out id)) return null;
            if (message.Action == "version") return serializer.Serialize(new { id = message.Id, value = updates.ActiveVersion() });
            if (message.Action != "check") return serializer.Serialize(new { id = message.Id, error = "未知的更新操作。" });
            await CheckForUpdate(true);
            return serializer.Serialize(new { id = message.Id, value = true });
        }

        private async Task CheckForUpdate(bool manual)
        {
            if (IsDisposed) return;
            if (manual) manualUpdateRequested = true;
            if (checkingUpdate) return;
            checkingUpdate = true;
            var cancellation = updateLifetime.Token;
            try
            {
                var active = updates.ActiveWeb();
                if (active.Item1 > webRevision)
                {
                    await OfferWebReload(active);
                    return;
                }
                WindowsUpdates.SignedRelease signed = await updates.CheckAsync(cancellation);
                if (IsDisposed) return;
                var release = signed.Data;
                bool native = release.NativeRevision > PackageInfo.NativeRevision;
                bool web = updates.CompatibleWeb(release) && release.WebRevision > active.Item1;
                if (!native && !web)
                {
                    if (manualUpdateRequested) MessageBox.Show(this, "当前 Windows 版本已是最新。", "版本与更新", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    return;
                }

                bool installed = native && IsInstalledCopy();
                var asset = native ? (installed ? release.Installer : release.Portable) : release.Web;
                string sizeHint = FormatSize(asset.Length);
                string prompt = native
                    ? "发现 Beta V" + release.Version + " 的 Windows 程序更新（约 " + sizeHint + "，支持多线程加速）。要下载并更新吗？"
                    : "发现 Beta V" + release.Version + " 的极速热更新（约 " + sizeHint + "）。要下载并立即应用吗？";
                if (MessageBox.Show(this, prompt, "版本与更新", MessageBoxButtons.YesNo, MessageBoxIcon.Information) != DialogResult.Yes) return;

                var progress = new Progress<WindowsUpdates.DownloadProgress>(p =>
                {
                    if (!IsDisposed && checkingUpdate)
                        Text = "To Writing Studio · 下载更新 " + p.Percent + "% · " +
                            FormatSize(p.DownloadedBytes) + "/" + FormatSize(p.TotalBytes) + " · " + FormatSpeed(p.BytesPerSecond);
                });
                string file = await updates.DownloadAsync(asset, cancellation, progress);
                cancellation.ThrowIfCancellationRequested();
                if (native)
                {
                    if (MessageBox.Show(this, "更新已下载并验证。保存当前内容后，即可打开新版。现在继续吗？", "版本与更新",
                        MessageBoxButtons.OKCancel, MessageBoxIcon.Information) != DialogResult.OK) return;
                    if (!WindowsUpdates.MatchesAsset(file, asset)) throw new InvalidDataException("Windows 更新文件校验失败。");
                    Process.Start(new ProcessStartInfo(file) { UseShellExecute = true, WorkingDirectory = Path.GetDirectoryName(file) });
                    Close();
                }
                else
                {
                    await Task.Run(() => updates.InstallWeb(signed, file, cancellation), cancellation);
                    if (!IsDisposed) await OfferWebReload(updates.ActiveWeb());
                }
            }
            catch (OperationCanceledException)
            {
                if (!cancellation.IsCancellationRequested && !IsDisposed && manualUpdateRequested)
                    MessageBox.Show(this, "Windows 更新已超时，可以稍后重试。", "版本与更新", MessageBoxButtons.OK, MessageBoxIcon.Information);
            }
            catch (Exception error)
            {
                if (!IsDisposed && (manualUpdateRequested || Text.Contains("下载更新")))
                    MessageBox.Show(this, error is IOException || error is InvalidDataException ? error.Message : "暂时无法应用 Windows 更新，请稍后再试。",
                        "版本与更新", MessageBoxButtons.OK, MessageBoxIcon.Information);
            }
            finally
            {
                checkingUpdate = false;
                manualUpdateRequested = false;
                if (!IsDisposed) Text = "To Writing Studio";
            }
        }

        private async Task OfferWebReload(Tuple<int, string> assets)
        {
            if (MessageBox.Show(this, "热更新已下载。保存当前内容后，可以立即重新载入，也可以在下次启动时应用。现在重新载入吗？",
                "版本与更新", MessageBoxButtons.OKCancel, MessageBoxIcon.Information) != DialogResult.OK) return;
            var view = browser.CoreWebView2;
            await view.CallDevToolsProtocolMethodAsync("Network.clearBrowserCache", "{}");
            if (IsDisposed) return;
            view.SetVirtualHostNameToFolderMapping(LocalHost, assets.Item2, CoreWebView2HostResourceAccessKind.DenyCors);
            webRevision = assets.Item1;
            view.Reload();
        }

        private static string FormatSize(long bytes)
        {
            if (bytes >= 1024L * 1024L)
                return (bytes / (1024.0 * 1024.0)).ToString("0.0", System.Globalization.CultureInfo.InvariantCulture) + " MB";
            return Math.Max(1, (int)Math.Round(bytes / 1024.0)).ToString(System.Globalization.CultureInfo.InvariantCulture) + " KB";
        }

        private static string FormatSpeed(double bytesPerSecond)
        {
            if (bytesPerSecond >= 1024.0 * 1024.0)
                return (bytesPerSecond / (1024.0 * 1024.0)).ToString("0.00", System.Globalization.CultureInfo.InvariantCulture) + " MB/s";
            return Math.Max(1, (int)Math.Round(bytesPerSecond / 1024.0)).ToString(System.Globalization.CultureInfo.InvariantCulture) + " KB/s";
        }

        private static bool IsInstalledCopy()
        {
            const string uninstall = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\{C6733117-927A-4BB8-A0C4-9487446B3DD1}_is1";
            using (var key = Registry.CurrentUser.OpenSubKey(uninstall))
            {
                string location = key == null ? null : key.GetValue("InstallLocation") as string;
                return !String.IsNullOrEmpty(location) && String.Equals(location.TrimEnd('\\'), Application.StartupPath, StringComparison.OrdinalIgnoreCase);
            }
        }

        protected override void OnFormClosed(FormClosedEventArgs args)
        {
            automaticUpdate.Dispose();
            updateLifetime.Cancel();
            updateLifetime.Dispose();
            base.OnFormClosed(args);
        }

        private static bool IsLocal(string value)
        {
            Uri uri;
            return Uri.TryCreate(value, UriKind.Absolute, out uri)
                && uri.Scheme == Uri.UriSchemeHttps && uri.Host == LocalHost && uri.IsDefaultPort;
        }

        private void OpenLink(string value)
        {
            Uri uri;
            if (!Uri.TryCreate(value, UriKind.Absolute, out uri)
                || (uri.Scheme != Uri.UriSchemeHttps && uri.Scheme != Uri.UriSchemeHttp))
                return;
            try
            {
                Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true });
            }
            catch (System.ComponentModel.Win32Exception)
            {
                MessageBox.Show(this, "系统没有可用的浏览器来打开这个链接。", Text,
                    MessageBoxButtons.OK, MessageBoxIcon.Information);
            }
        }
    }
}
