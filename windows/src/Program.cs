using System;
using System.ComponentModel;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows.Forms;

[assembly: AssemblyTitle("To Writing Studio")]
[assembly: AssemblyProduct("To Writing Studio")]
[assembly: AssemblyDescription("To 写作工作台 · Windows端")]

namespace ToWritingStudio
{
    internal static class Program
    {
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern IntPtr LoadLibraryEx(string path, IntPtr file, uint flags);

        [STAThread]
        private static void Main()
        {
            // The Framework compiler's legacy defaults do not negotiate TLS 1.2 with To Account,
            // and cap concurrent HTTP connections per host at 2 (too slow for parallel update downloads).
            ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
            ServicePointManager.DefaultConnectionLimit = 16;
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            try
            {
                string localData = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "To Writing Studio");
                string package = Unpack(Path.Combine(localData, "packages"));
                string libraries = Path.Combine(package, "runtime");
                AppDomain.CurrentDomain.AssemblyResolve += (sender, args) =>
                {
                    string name = new AssemblyName(args.Name).Name;
                    if (name != "Microsoft.Web.WebView2.Core" && name != "Microsoft.Web.WebView2.WinForms")
                        return null;
                    return Assembly.LoadFrom(Path.Combine(libraries, name + ".dll"));
                };
                string loader = Path.Combine(libraries, "WebView2Loader.dll");
                const uint loadFromOwnDirectory = 0x00000100;
                const uint loadFromSystemDirectory = 0x00000800;
                if (LoadLibraryEx(loader, IntPtr.Zero, loadFromOwnDirectory | loadFromSystemDirectory) == IntPtr.Zero)
                    throw new Win32Exception(Marshal.GetLastWin32Error());
                RunWindow(package, localData);
            }
            catch (Exception error)
            {
                MessageBox.Show("无法启动 To 写作工作台。\n\n" + error.Message, "To 写作工作台",
                    MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        // Resolve WebView2 assemblies after the embedded runtime has been unpacked.
        [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
        private static void RunWindow(string package, string localData)
        {
            var updates = new WindowsUpdates(localData, Path.Combine(package, "www"));
            Application.Run(new StudioWindow(updates, Path.Combine(localData, "profile")));
        }

        private static string Unpack(string packageRoot)
        {
            Directory.CreateDirectory(packageRoot);
            string package = Path.Combine(packageRoot, PackageInfo.Fingerprint);
            if (Directory.Exists(package)) return package;

            string stage = Path.Combine(packageRoot, Guid.NewGuid().ToString("N", CultureInfo.InvariantCulture));
            Directory.CreateDirectory(stage);
            try
            {
                using (Stream payload = Assembly.GetExecutingAssembly().GetManifestResourceStream("To.Payload"))
                using (var archive = new ZipArchive(payload, ZipArchiveMode.Read))
                    archive.ExtractToDirectory(stage);
                try
                {
                    Directory.Move(stage, package);
                }
                catch (IOException)
                {
                    if (!Directory.Exists(package)) throw;
                }
            }
            finally
            {
                if (Directory.Exists(stage)) Directory.Delete(stage, true);
            }
            return package;
        }
    }
}
