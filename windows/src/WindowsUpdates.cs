using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace ToWritingStudio
{
    internal sealed class WindowsUpdates
    {
        private static readonly string Mirror = PackageInfo.MirrorBase;
        private static readonly string GitHub = "https://github.com/TheshyOcean/to-writing-studio/releases/download/" + PackageInfo.ReleaseTag + "/";
        private const int ManifestLimit = 64 * 1024;
        private const long ExpandedWebLimit = 64L * 1024 * 1024;
        private const long NativeLimit = 256L * 1024 * 1024;
        private static readonly string[] RequiredWebFiles = { "desktop.html", "studio.js", "js/tws-updates.js" };
        private static readonly Regex WebPath = new Regex(@"\A(?:[a-z0-9_-][a-z0-9_.-]*\.(?:html|css|js|webmanifest)|js/[a-z0-9_-][a-z0-9_.-]*\.(?:css|js))\z", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
        private static readonly Regex Digest = new Regex(@"\A[a-f0-9]{64}\z", RegexOptions.CultureInvariant);
        private static readonly HttpClient Client = new HttpClient(new HttpClientHandler { UseCookies = false })
        {
            Timeout = Timeout.InfiniteTimeSpan
        };

        private readonly string root;
        private readonly string bundledWeb;
        private readonly string publicKey;

        internal WindowsUpdates(string localData, string bundledWeb)
        {
            root = Path.GetFullPath(Path.Combine(localData, "updates"));
            this.bundledWeb = bundledWeb;
            using (var reader = new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream("To.UpdatePublicKey")))
                publicKey = reader.ReadToEnd();
        }

        public sealed class Envelope
        {
            public string Payload { get; set; }
            public string Signature { get; set; }
        }

        public sealed class Release
        {
            public int Schema { get; set; }
            public string Channel { get; set; }
            public string Version { get; set; }
            public int NativeRevision { get; set; }
            public int WebRevision { get; set; }
            public string AssetBase { get; set; }
            public Asset Web { get; set; }
            public Asset Installer { get; set; }
            public Asset Portable { get; set; }
        }

        public sealed class Asset
        {
            public string Name { get; set; }
            public long Length { get; set; }
            public string Sha256 { get; set; }
        }

        internal sealed class SignedRelease
        {
            internal readonly Release Data;
            internal readonly string Json;

            internal SignedRelease(Release data, string json)
            {
                Data = data;
                Json = json;
            }
        }

        internal Tuple<int, string> ActiveWeb()
        {
            var bundled = Tuple.Create(PackageInfo.WebRevision, bundledWeb);
            if (!Directory.Exists(root)) return bundled;
            var active = bundled;
            foreach (string directory in Directory.EnumerateDirectories(root, "web-*"))
            {
                try
                {
                    var metadata = new FileInfo(Path.Combine(directory, "update.json"));
                    if (!metadata.Exists || metadata.Length > ManifestLimit) continue;
                    Release release = ReadManifest(File.ReadAllText(metadata.FullName)).Data;
                    string assets = Path.Combine(directory, "www");
                    if (CompatibleWeb(release) && release.WebRevision > active.Item1 &&
                        directory == WebDirectory(release) && Array.TrueForAll(RequiredWebFiles, file => File.Exists(Path.Combine(assets, file))))
                        active = Tuple.Create(release.WebRevision, assets);
                }
                catch (InvalidDataException) { }
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
            }
            return active;
        }

        internal bool CompatibleWeb(Release release)
        {
            return release.NativeRevision == PackageInfo.NativeRevision && release.Version == PackageInfo.Version &&
                release.AssetBase == PackageInfo.AssetBase;
        }

        internal async Task<SignedRelease> CheckAsync(CancellationToken cancellation)
        {
            var sources = new List<string>();
            if (!String.IsNullOrEmpty(Mirror)) sources.Add(Mirror + "update.json");
            sources.Add(GitHub + PackageInfo.ManifestName);
            return await TrySourcesAsync(sources.ToArray(), TimeSpan.FromSeconds(30),
                async (url, token) =>
                {
                    using (var bytes = new MemoryStream())
                    {
                        await FetchAsync(url, bytes, ManifestLimit, token, null).ConfigureAwait(false);
                        return ReadManifest(Encoding.UTF8.GetString(bytes.ToArray()));
                    }
                }, cancellation).ConfigureAwait(false);
        }

        internal SignedRelease ReadManifest(string json)
        {
            try
            {
                var serializer = new JavaScriptSerializer { MaxJsonLength = ManifestLimit, RecursionLimit = 16 };
                Envelope envelope = serializer.Deserialize<Envelope>(json);
                if (envelope == null || String.IsNullOrEmpty(envelope.Payload) || String.IsNullOrEmpty(envelope.Signature))
                    throw new InvalidDataException("Windows 更新清单不完整。");
                byte[] payload = Convert.FromBase64String(envelope.Payload);
                byte[] signature = Convert.FromBase64String(envelope.Signature);
                using (var rsa = new RSACryptoServiceProvider(new CspParameters(24)) { PersistKeyInCsp = false })
                {
                    rsa.FromXmlString(publicKey);
                    if (!rsa.VerifyData(payload, CryptoConfig.MapNameToOID("SHA256"), signature))
                        throw new InvalidDataException("Windows 更新签名验证失败。");
                }
                Release release = serializer.Deserialize<Release>(Encoding.UTF8.GetString(payload));
                Version version;
                if (release == null || release.Schema != 1 || release.Channel != PackageInfo.Channel ||
                    !Version.TryParse(release.Version, out version) || version.Build < 0 || version.Revision != -1 ||
                    release.Version != version.ToString() || release.NativeRevision < 1 || release.WebRevision < 1 ||
                    !Digest.IsMatch(release.AssetBase ?? ""))
                    throw new InvalidDataException("Windows 更新清单格式不正确。");

                string fileBase = PackageInfo.FilePrefix + release.Version + "-Windows-x64-r" +
                    release.NativeRevision.ToString(CultureInfo.InvariantCulture);
                CheckAsset(release.Web, PackageInfo.WebPrefix + release.WebRevision.ToString(CultureInfo.InvariantCulture) + ".zip", ExpandedWebLimit);
                CheckAsset(release.Installer, fileBase + "-Setup.exe", NativeLimit);
                CheckAsset(release.Portable, fileBase + ".exe", NativeLimit);
                return new SignedRelease(release, json);
            }
            catch (Exception error)
            {
                if (!(error is ArgumentException || error is FormatException || error is InvalidOperationException || error is CryptographicException)) throw;
                throw new InvalidDataException("Windows 更新清单无法验证。", error);
            }
        }

        private static void CheckAsset(Asset asset, string expectedName, long limit)
        {
            if (asset == null || asset.Name != expectedName || asset.Length < 1 || asset.Length > limit || !Digest.IsMatch(asset.Sha256 ?? ""))
                throw new InvalidDataException("Windows 更新文件清单不正确。");
        }

        internal async Task<string> DownloadAsync(Asset asset, CancellationToken cancellation, IProgress<int> progress)
        {
            string folder = Path.Combine(root, "downloads", asset.Sha256);
            Directory.CreateDirectory(folder);
            string path = Path.Combine(folder, asset.Name);
            if (await Task.Run(() => MatchesAsset(path, asset), cancellation).ConfigureAwait(false)) return path;
            string temporary = Path.Combine(folder, Guid.NewGuid().ToString("N") + ".part");
            try
            {
                string name = Uri.EscapeDataString(asset.Name);
                var sources = new List<string>();
                if (!String.IsNullOrEmpty(Mirror)) sources.Add(Mirror + "files/" + name);
                sources.Add(GitHub + name);
                return await TrySourcesAsync(sources.ToArray(), TimeSpan.FromMinutes(10), async (url, token) =>
                {
                    using (var output = new FileStream(temporary, FileMode.Create, FileAccess.Write, FileShare.None, 65536, true))
                        await FetchAsync(url, output, asset.Length, token, progress).ConfigureAwait(false);
                    if (!await Task.Run(() => MatchesAsset(temporary, asset), token).ConfigureAwait(false))
                        throw new InvalidDataException("下载的 Windows 更新文件校验失败。");
                    // Keep the signed destination stable if another workbench window downloads the same file.
                    if (MatchesAsset(path, asset)) return path;
                    if (File.Exists(path)) File.Replace(temporary, path, null);
                    else
                    {
                        try { File.Move(temporary, path); }
                        catch (IOException) { if (!MatchesAsset(path, asset)) throw; }
                    }
                    return path;
                }, cancellation).ConfigureAwait(false);
            }
            finally { if (File.Exists(temporary)) File.Delete(temporary); }
        }

        internal string InstallWeb(SignedRelease signed, string archivePath, CancellationToken cancellation)
        {
            Release release = signed.Data;
            if (!CompatibleWeb(release) || !MatchesAsset(archivePath, release.Web))
                throw new InvalidDataException("这份资源更新与当前 Windows 版本不兼容。");
            var active = ActiveWeb();
            if (active.Item1 >= release.WebRevision) return active.Item2;
            string destination = WebDirectory(release);
            string stage = Path.Combine(root, "incoming-" + Guid.NewGuid().ToString("N"));
            string web = Path.Combine(stage, "www");
            Directory.CreateDirectory(web);
            try
            {
                CopyBundle(bundledWeb, web, cancellation);
                var written = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                long total = 0;
                using (var archive = ZipFile.OpenRead(archivePath))
                {
                    foreach (ZipArchiveEntry entry in archive.Entries)
                    {
                        cancellation.ThrowIfCancellationRequested();
                        string name = entry.FullName;
                        if (name == "js/" && entry.Length == 0) continue;
                        if (!WebPath.IsMatch(name) || !written.Add(name) || written.Count > 1024 ||
                            entry.Length > ExpandedWebLimit - total)
                            throw new InvalidDataException("资源更新中包含无法应用的文件。");
                        total += entry.Length;
                        string target = Path.Combine(web, name.Replace('/', Path.DirectorySeparatorChar));
                        Directory.CreateDirectory(Path.GetDirectoryName(target));
                        entry.ExtractToFile(target, true);
                    }
                }
                if (!written.IsSupersetOf(RequiredWebFiles)) throw new InvalidDataException("Windows 资源包不完整。");
                File.WriteAllText(Path.Combine(stage, "update.json"), signed.Json, Encoding.UTF8);
                try { Directory.Move(stage, destination); }
                catch (IOException) { if (ActiveWeb().Item1 < release.WebRevision) throw; }
                return ActiveWeb().Item2;
            }
            finally
            {
                if (Directory.Exists(stage) && Path.GetDirectoryName(stage) == root)
                    Directory.Delete(stage, true);
            }
        }

        private string WebDirectory(Release release)
        {
            return Path.Combine(root, "web-" + release.WebRevision.ToString(CultureInfo.InvariantCulture) + "-" + release.Web.Sha256.Substring(0, 20));
        }

        private static void CopyBundle(string source, string destination, CancellationToken cancellation)
        {
            foreach (string file in Directory.EnumerateFiles(source))
            {
                cancellation.ThrowIfCancellationRequested();
                File.Copy(file, Path.Combine(destination, Path.GetFileName(file)));
            }
            foreach (string directory in Directory.EnumerateDirectories(source))
            {
                string next = Path.Combine(destination, Path.GetFileName(directory));
                Directory.CreateDirectory(next);
                CopyBundle(directory, next, cancellation);
            }
        }

        internal static bool MatchesAsset(string path, Asset asset)
        {
            var file = new FileInfo(path);
            if (!file.Exists || file.Length != asset.Length) return false;
            using (var stream = File.OpenRead(path))
            using (var hash = SHA256.Create())
                return String.Equals(BitConverter.ToString(hash.ComputeHash(stream)).Replace("-", ""), asset.Sha256, StringComparison.OrdinalIgnoreCase);
        }

        private static async Task FetchAsync(string url, Stream destination, long limit, CancellationToken token, IProgress<int> progress)
        {
            using (var request = new HttpRequestMessage(HttpMethod.Get, url))
            {
                request.Headers.CacheControl = new CacheControlHeaderValue { NoCache = true };
                using (var response = await Client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, token).ConfigureAwait(false))
                {
                    response.EnsureSuccessStatusCode();
                    if (response.RequestMessage.RequestUri.Scheme != Uri.UriSchemeHttps || response.Content.Headers.ContentLength > limit)
                        throw new InvalidDataException("Windows 更新的传输不符合预期。");
                    using (var stream = await response.Content.ReadAsStreamAsync().ConfigureAwait(false))
                    {
                        var buffer = new byte[65536];
                        long total = 0;
                        int count;
                        int percent = -1;
                        while ((count = await stream.ReadAsync(buffer, 0, buffer.Length, token).ConfigureAwait(false)) != 0)
                        {
                            total += count;
                            if (total > limit) throw new InvalidDataException("Windows 更新超过文件大小限制。");
                            await destination.WriteAsync(buffer, 0, count, token).ConfigureAwait(false);
                            int next = (int)(total * 100 / limit);
                            if (progress != null && next != percent) { progress.Report(next); percent = next; }
                        }
                    }
                }
            }
        }

        private static async Task<T> TrySourcesAsync<T>(string[] urls, TimeSpan perSourceTimeout, Func<string, CancellationToken, Task<T>> operation,
            CancellationToken cancellation)
        {
            Exception last = null;
            foreach (string url in urls)
            {
                using (var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellation))
                {
                    timeout.CancelAfter(perSourceTimeout);
                    try { return await operation(url, timeout.Token).ConfigureAwait(false); }
                    catch (Exception error)
                    {
                        if (!(error is HttpRequestException || error is IOException || error is InvalidDataException || error is OperationCanceledException)) throw;
                        cancellation.ThrowIfCancellationRequested();
                        last = error;
                    }
                }
            }
            throw new IOException("暂时无法取得已验证的 Windows 更新，请稍后再试。", last);
        }
    }
}
