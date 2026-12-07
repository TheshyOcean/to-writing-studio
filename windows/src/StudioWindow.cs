using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace ToWritingStudio
{
    internal sealed class StudioWindow : Form
    {
        private const string LocalHost = "towritingstudio.invalid";
        private const string LandingPage = "https://" + LocalHost + "/desktop.html";
        private readonly string assets;
        private readonly string profile;
        private readonly WebView2 browser;

        internal StudioWindow(string assets, string profile)
        {
            this.assets = assets;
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
                view.SetVirtualHostNameToFolderMapping(LocalHost, assets, CoreWebView2HostResourceAccessKind.DenyCors);
                view.Settings.AreHostObjectsAllowed = false;
                view.Settings.IsWebMessageEnabled = true;
                view.Settings.IsStatusBarEnabled = false;
                view.Settings.IsPasswordAutosaveEnabled = false;
                view.NavigationStarting += (control, navigation) =>
                {
                    if (IsLocal(navigation.Uri))
                    {
                        var destination = new UriBuilder(navigation.Uri);
                        if (destination.Path == "/")
                        {
                            // The bundled site links home with ./, but WebView2 does not serve a directory index.
                            navigation.Cancel = true;
                            destination.Path = "/index.html";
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
                    if (IsLocal(request.Uri)) view.Navigate(request.Uri);
                    else OpenLink(request.Uri);
                };
                view.WebMessageReceived += async (control, message) =>
                {
                    if (!IsLocal(message.Source)) return;
                    string reply = await AccountBridge.Reply(message.WebMessageAsJson);
                    if (reply != null && !IsDisposed && IsLocal(view.Source)) view.PostWebMessageAsJson(reply);
                };
                await view.AddScriptToExecuteOnDocumentCreatedAsync(AccountBridge.ReadScript());
                if (!IsDisposed) view.Navigate(LandingPage);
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
