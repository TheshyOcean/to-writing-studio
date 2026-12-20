using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Net;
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
        private const string Mirror = "https://to-update-mirror-production.up.railway.app/windows/";
        private const string GitHub = "https://github.com/TheshyOcean/to-writing-studio/releases/download/windows-latest/";
        private const int ManifestLimit = 64 * 1024;
        private const long ExpandedWebLimit = 64L * 1024 * 1024;
        private const long NativeLimit = 256L * 1024 * 1024;
        private const long ParallelThreshold = 2L * 1024 * 1024;
        private const int ProbeBytes = 128 * 1024;
        private const int ChunkBytes = 2 * 1024 * 1024;
        private const int ParallelWorkers = 6;
        private static readonly string[] RequiredWebFiles = { "desktop.html", "studio.js", "js/tws-updates.js" };
        private static readonly Regex WebPath = new Regex(@"\A(?:[a-z0-9_-][a-z0-9_.-]*\.(?:html|css|js|webmanifest)|js/[a-z0-9_-][a-z0-9_.-]*\.(?:css|js))\z", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
        private static readonly Regex NativeBaseName = new Regex(@"\ATo-Writing-Studio-Beta-V\d+\.\d+\.\d+-Windows-x64-r(\d+)\z", RegexOptions.CultureInvariant);
        private static readonly Regex Digest = new Regex(@"\A[a-f0-9]{64}\z", RegexOptions.CultureInvariant);
        private static readonly HttpClient Client = new HttpClient(new HttpClientHandler { UseCookies = false })
        {
            Timeout = Timeout.InfiniteTimeSpan
        };

        static WindowsUpdates()
        {
            if (ServicePointManager.DefaultConnectionLimit < 16)
                ServicePointManager.DefaultConnectionLimit = 16;
        }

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

        internal sealed class DownloadProgress
        {
            internal int Percent;
            internal long DownloadedBytes;
            internal long TotalBytes;
            internal double BytesPerSecond;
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

        private sealed class ProbeHit
        {
            internal string OriginalUrl;
            internal string ResolvedUrl;
            internal byte[] Head;
        }

        internal Tuple<int, string> ActiveWeb()
        {
            var active = ActiveWebDetails();
            return Tuple.Create(active.Item1, active.Item2);
        }

        internal string ActiveVersion()
        {
            return ActiveWebDetails().Item3;
        }

        private Tuple<int, string, string> ActiveWebDetails()
        {
            var bundled = Tuple.Create(PackageInfo.WebRevision, bundledWeb, PackageInfo.Version);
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
                        active = Tuple.Create(release.WebRevision, assets, release.Version);
                }
                catch (InvalidDataException) { }
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
            }
            return active;
        }

        internal bool CompatibleWeb(Release release)
        {
            // Decoupled from Version so JS/CSS/HTML releases hot-update in ~750 KB whenever native host & static assets match.
            return release.NativeRevision == PackageInfo.NativeRevision && release.AssetBase == PackageInfo.AssetBase;
        }

        internal async Task<SignedRelease> CheckAsync(CancellationToken cancellation)
        {
            return await TrySourcesAsync(new[] { Mirror + "update.json", GitHub + "windows-update.json" },
                TimeSpan.FromSeconds(30),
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
                if (release == null || release.Schema != 1 || release.Channel != "windows-x64" ||
                    !Version.TryParse(release.Version, out version) || version.Build < 0 || version.Revision != -1 ||
                    release.Version != version.ToString() || release.NativeRevision < 1 || release.WebRevision < 1 ||
                    !Digest.IsMatch(release.AssetBase ?? ""))
                    throw new InvalidDataException("Windows 更新清单格式不正确。");

                CheckAsset(release.Web, "windows-web-r" + release.WebRevision.ToString(CultureInfo.InvariantCulture) + ".zip", ExpandedWebLimit);
                string expectedNativeRev = release.NativeRevision.ToString(CultureInfo.InvariantCulture);
                string portableName = release.Portable != null ? release.Portable.Name : null;
                string portableBase = (portableName != null && portableName.EndsWith(".exe", StringComparison.Ordinal))
                    ? portableName.Substring(0, portableName.Length - 4) : "";
                Match nativeMatch = NativeBaseName.Match(portableBase);
                if (!nativeMatch.Success || nativeMatch.Groups[1].Value != expectedNativeRev)
                    throw new InvalidDataException("Windows 更新文件清单不正确。");
                CheckAsset(release.Installer, portableBase + "-Setup.exe", NativeLimit);
                CheckAsset(release.Portable, portableBase + ".exe", NativeLimit);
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

        internal async Task<string> DownloadAsync(Asset asset, CancellationToken cancellation, IProgress<DownloadProgress> progress)
        {
            string folder = Path.Combine(root, "downloads", asset.Sha256);
            Directory.CreateDirectory(folder);
            string path = Path.Combine(folder, asset.Name);
            if (await Task.Run(() => MatchesAsset(path, asset), cancellation).ConfigureAwait(false)) return path;
            string temporary = Path.Combine(folder, Guid.NewGuid().ToString("N") + ".part");
            try
            {
                string name = Uri.EscapeDataString(asset.Name);
                string[] urls = { Mirror + "files/" + name, GitHub + name };

                if (asset.Length >= ParallelThreshold)
                {
                    ProbeHit winner = await RaceRangeProbeAsync(urls, asset.Length, cancellation).ConfigureAwait(false);
                    if (winner != null)
                    {
                        try
                        {
                            using (var parallelTimeout = CancellationTokenSource.CreateLinkedTokenSource(cancellation))
                            {
                                parallelTimeout.CancelAfter(TimeSpan.FromMinutes(10));
                                await DownloadParallelRangesAsync(winner, temporary, asset.Length, parallelTimeout.Token, progress).ConfigureAwait(false);
                            }
                            if (await Task.Run(() => MatchesAsset(temporary, asset), cancellation).ConfigureAwait(false))
                                return CommitDownload(temporary, path, asset);
                        }
                        catch (Exception error)
                        {
                            if (!(error is HttpRequestException || error is IOException || error is InvalidDataException || error is OperationCanceledException)) throw;
                            cancellation.ThrowIfCancellationRequested();
                        }
                        if (File.Exists(temporary)) File.Delete(temporary);
                        // Reorder fallback URLs so the alternative source is tried first if the ranged source failed.
                        if (String.Equals(winner.OriginalUrl, urls[0], StringComparison.Ordinal))
                            urls = new[] { urls[1], urls[0] };
                    }
                }

                return await TrySourcesAsync(urls,
                    TimeSpan.FromMinutes(10),
                    async (url, token) =>
                    {
                        using (var output = new FileStream(temporary, FileMode.Create, FileAccess.Write, FileShare.None, 65536, true))
                            await FetchAsync(url, output, asset.Length, token, progress).ConfigureAwait(false);
                        if (!await Task.Run(() => MatchesAsset(temporary, asset), token).ConfigureAwait(false))
                            throw new InvalidDataException("下载的 Windows 更新文件校验失败。");
                        return CommitDownload(temporary, path, asset);
                    }, cancellation).ConfigureAwait(false);
            }
            finally { if (File.Exists(temporary)) File.Delete(temporary); }
        }

        private static string CommitDownload(string temporary, string path, Asset asset)
        {
            // Keep the signed destination stable if another workbench window downloads the same file.
            if (MatchesAsset(path, asset)) return path;
            if (File.Exists(path)) File.Replace(temporary, path, null);
            else
            {
                try { File.Move(temporary, path); }
                catch (IOException) { if (!MatchesAsset(path, asset)) throw; }
            }
            return path;
        }

        private static async Task<ProbeHit> RaceRangeProbeAsync(string[] urls, long expectedLength, CancellationToken cancellation)
        {
            using (var raceCts = CancellationTokenSource.CreateLinkedTokenSource(cancellation))
            {
                raceCts.CancelAfter(TimeSpan.FromSeconds(12));
                var pending = new List<Task<ProbeHit>>(urls.Length);
                foreach (string url in urls)
                    pending.Add(ProbeRangeSourceAsync(url, expectedLength, raceCts.Token));

                while (pending.Count > 0)
                {
                    Task<ProbeHit> finished = await Task.WhenAny(pending).ConfigureAwait(false);
                    pending.Remove(finished);
                    ProbeHit hit = await finished.ConfigureAwait(false);
                    if (hit != null)
                    {
                        raceCts.Cancel();
                        return hit;
                    }
                }
                return null;
            }
        }

        private static async Task<ProbeHit> ProbeRangeSourceAsync(string url, long expectedLength, CancellationToken token)
        {
            try
            {
                int probeLen = (int)Math.Min(ProbeBytes, expectedLength);
                using (var request = new HttpRequestMessage(HttpMethod.Get, url))
                {
                    request.Headers.CacheControl = new CacheControlHeaderValue { NoCache = true };
                    request.Headers.Range = new RangeHeaderValue(0, probeLen - 1);
                    using (var response = await Client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, token).ConfigureAwait(false))
                    {
                        if (response.StatusCode != HttpStatusCode.PartialContent) return null;
                        Uri resolved = response.RequestMessage.RequestUri;
                        if (resolved == null || resolved.Scheme != Uri.UriSchemeHttps) return null;
                        ContentRangeHeaderValue range = response.Content.Headers.ContentRange;
                        if (range == null || !range.HasLength || range.Length != expectedLength || range.From != 0)
                            return null;
                        byte[] head = await ReadExactAsync(response.Content, probeLen, token, null).ConfigureAwait(false);
                        return new ProbeHit { OriginalUrl = url, ResolvedUrl = resolved.AbsoluteUri, Head = head };
                    }
                }
            }
            catch
            {
                return null;
            }
        }

        private static async Task DownloadParallelRangesAsync(ProbeHit winner, string temporary, long totalLength,
            CancellationToken token, IProgress<DownloadProgress> progress)
        {
            long downloaded = winner.Head.Length;
            var clock = Stopwatch.StartNew();
            long lastReportMs = 0;
            int lastPercent = -1;
            var progressLock = new object();
            var fileLock = new object();

            Action<int> report = delta =>
            {
                long nowTotal = Interlocked.Add(ref downloaded, delta);
                if (progress == null) return;
                int pct = (int)(nowTotal * 100 / totalLength);
                long elapsed = clock.ElapsedMilliseconds;
                bool emit = false;
                lock (progressLock)
                {
                    if (nowTotal >= totalLength || pct != lastPercent || elapsed - lastReportMs >= 250)
                    {
                        lastPercent = pct;
                        lastReportMs = elapsed;
                        emit = true;
                    }
                }
                if (emit)
                {
                    double secs = Math.Max(0.25, elapsed / 1000.0);
                    progress.Report(new DownloadProgress
                    {
                        Percent = Math.Min(100, Math.Max(0, pct)),
                        DownloadedBytes = nowTotal,
                        TotalBytes = totalLength,
                        BytesPerSecond = nowTotal / secs
                    });
                }
            };

            report(0);

            var queue = new ConcurrentQueue<Tuple<long, long>>();
            for (long offset = winner.Head.Length; offset < totalLength; offset += ChunkBytes)
            {
                long end = Math.Min(totalLength - 1, offset + ChunkBytes - 1);
                queue.Enqueue(Tuple.Create(offset, end));
            }

            string activeUrl = winner.ResolvedUrl;
            using (var output = new FileStream(temporary, FileMode.Create, FileAccess.Write, FileShare.None, 65536, false))
            {
                output.SetLength(totalLength);
                output.Position = 0;
                output.Write(winner.Head, 0, winner.Head.Length);

                using (var failCts = CancellationTokenSource.CreateLinkedTokenSource(token))
                {
                    int workerCount = Math.Min(ParallelWorkers, Math.Max(1, queue.Count));
                    var workers = new Task[workerCount];
                    for (int i = 0; i < workerCount; i++)
                    {
                        workers[i] = Task.Run(async () =>
                        {
                            Tuple<long, long> chunk;
                            while (!failCts.IsCancellationRequested && queue.TryDequeue(out chunk))
                            {
                                byte[] data = await FetchChunkWithRetryAsync(
                                    () => Volatile.Read(ref activeUrl),
                                    nextUrl => Volatile.Write(ref activeUrl, nextUrl),
                                    winner.OriginalUrl,
                                    chunk.Item1, chunk.Item2, totalLength,
                                    failCts.Token, report).ConfigureAwait(false);
                                lock (fileLock)
                                {
                                    output.Position = chunk.Item1;
                                    output.Write(data, 0, data.Length);
                                }
                            }
                        }, failCts.Token);
                    }
                    try
                    {
                        await Task.WhenAll(workers).ConfigureAwait(false);
                    }
                    catch
                    {
                        failCts.Cancel();
                        throw;
                    }
                }
                output.Flush();
            }
        }

        private static async Task<byte[]> FetchChunkWithRetryAsync(
            Func<string> getUrl, Action<string> setUrl, string originalUrl,
            long start, long end, long totalLength,
            CancellationToken token, Action<int> reportBytes)
        {
            int expected = (int)(end - start + 1);
            Exception last = null;
            for (int attempt = 0; attempt < 4; attempt++)
            {
                token.ThrowIfCancellationRequested();
                int receivedThisAttempt = 0;
                string url = attempt >= 2 ? originalUrl : getUrl();
                try
                {
                    using (var chunkTimeout = CancellationTokenSource.CreateLinkedTokenSource(token))
                    {
                        chunkTimeout.CancelAfter(TimeSpan.FromSeconds(60));
                        using (var request = new HttpRequestMessage(HttpMethod.Get, url))
                        {
                            request.Headers.CacheControl = new CacheControlHeaderValue { NoCache = true };
                            request.Headers.Range = new RangeHeaderValue(start, end);
                            using (var response = await Client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, chunkTimeout.Token).ConfigureAwait(false))
                            {
                                if (response.StatusCode == HttpStatusCode.Forbidden || response.StatusCode == HttpStatusCode.Gone)
                                {
                                    setUrl(originalUrl);
                                    throw new HttpRequestException("Signed asset URL expired, retrying original source.");
                                }
                                if (response.StatusCode != HttpStatusCode.PartialContent)
                                    throw new InvalidDataException("服务器未返回预期的分片内容。");
                                Uri finalUri = response.RequestMessage.RequestUri;
                                if (finalUri == null || finalUri.Scheme != Uri.UriSchemeHttps)
                                    throw new InvalidDataException("Windows 更新分片传输不符合预期。");
                                ContentRangeHeaderValue range = response.Content.Headers.ContentRange;
                                if (range != null && range.HasLength && range.Length != totalLength)
                                    throw new InvalidDataException("Windows 更新分片大小与签名清单不匹配。");
                                if (!String.Equals(url, finalUri.AbsoluteUri, StringComparison.Ordinal))
                                    setUrl(finalUri.AbsoluteUri);

                                return await ReadExactAsync(response.Content, expected, chunkTimeout.Token, count =>
                                {
                                    receivedThisAttempt += count;
                                    reportBytes(count);
                                }).ConfigureAwait(false);
                            }
                        }
                    }
                }
                catch (Exception error)
                {
                    if (receivedThisAttempt > 0) reportBytes(-receivedThisAttempt);
                    if (!(error is HttpRequestException || error is IOException || error is InvalidDataException || error is OperationCanceledException)) throw;
                    token.ThrowIfCancellationRequested();
                    last = error;
                }
                await Task.Delay(400 * (attempt + 1), token).ConfigureAwait(false);
            }
            throw new IOException("Windows 更新分片下载失败。", last);
        }

        private static async Task<byte[]> ReadExactAsync(HttpContent content, int expectedLength, CancellationToken token, Action<int> onRead)
        {
            var data = new byte[expectedLength];
            int offset = 0;
            using (var stream = await content.ReadAsStreamAsync().ConfigureAwait(false))
            {
                while (offset < expectedLength)
                {
                    int toRead = Math.Min(65536, expectedLength - offset);
                    int count = await stream.ReadAsync(data, offset, toRead, token).ConfigureAwait(false);
                    if (count == 0) throw new IOException("分片传输提前中断。");
                    offset += count;
                    if (onRead != null) onRead(count);
                }
                // Guard against server sending more bytes than requested.
                var extra = new byte[1];
                if (await stream.ReadAsync(extra, 0, 1, token).ConfigureAwait(false) != 0)
                    throw new InvalidDataException("分片响应超出预期大小。");
            }
            return data;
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

        private static async Task FetchAsync(string url, Stream destination, long limit, CancellationToken token, IProgress<DownloadProgress> progress)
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
                        var clock = Stopwatch.StartNew();
                        long total = 0;
                        long lastReportMs = 0;
                        int count;
                        int percent = -1;
                        while ((count = await stream.ReadAsync(buffer, 0, buffer.Length, token).ConfigureAwait(false)) != 0)
                        {
                            total += count;
                            if (total > limit) throw new InvalidDataException("Windows 更新超过文件大小限制。");
                            await destination.WriteAsync(buffer, 0, count, token).ConfigureAwait(false);
                            if (progress != null)
                            {
                                int next = (int)(total * 100 / limit);
                                long elapsed = clock.ElapsedMilliseconds;
                                if (total >= limit || next != percent || elapsed - lastReportMs >= 250)
                                {
                                    percent = next;
                                    lastReportMs = elapsed;
                                    progress.Report(new DownloadProgress
                                    {
                                        Percent = Math.Min(100, Math.Max(0, next)),
                                        DownloadedBytes = total,
                                        TotalBytes = limit,
                                        BytesPerSecond = total / Math.Max(0.25, elapsed / 1000.0)
                                    });
                                }
                            }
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
