using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Reflection;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace ToWritingStudio
{
    internal static class AccountBridge
    {
        private const string Server = "https://to-account-production.up.railway.app";
        private const int MaxMessage = 24 * 1024 * 1024;
        private static readonly HttpClient Client = new HttpClient(new HttpClientHandler
        {
            AllowAutoRedirect = false,
            UseCookies = false,
            AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate
        }) { Timeout = TimeSpan.FromSeconds(30), MaxResponseContentBufferSize = MaxMessage };

        private static readonly Dictionary<string, string[]> Methods = new Dictionary<string, string[]>(StringComparer.Ordinal)
        {
            { "/v1/health", new[] { "GET" } }, { "/v1/login", new[] { "POST" } }, { "/v1/register", new[] { "POST" } },
            { "/v1/token/refresh", new[] { "POST" } }, { "/v1/me", new[] { "GET", "PATCH" } },
            { "/v1/sessions", new[] { "GET" } }, { "/v1/logout", new[] { "POST" } }, { "/v1/logout-all", new[] { "POST" } },
            { "/v1/password", new[] { "POST" } }, { "/v1/invites", new[] { "GET", "POST" } },
            { "/v1/workspace", new[] { "GET", "POST" } }, { "/v1/vault", new[] { "GET", "POST" } }
        };

        public sealed class Request
        {
            public string Id { get; set; }
            public Payload Payload { get; set; }
        }

        public sealed class Payload
        {
            public string Path { get; set; }
            public string Method { get; set; }
            public string Body { get; set; }
            public string Token { get; set; }
        }

        internal static string ReadScript()
        {
            using (var reader = new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream("To.AccountBridge")))
                return reader.ReadToEnd();
        }

        internal static async Task<string> Reply(string json)
        {
            if (json.Length > MaxMessage) return null;
            var serializer = new JavaScriptSerializer { MaxJsonLength = MaxMessage };
            Request message;
            try { message = serializer.Deserialize<Request>(json); }
            catch (ArgumentException) { return null; }
            catch (InvalidOperationException) { return null; }
            Guid id;
            if (message == null || !Guid.TryParseExact(message.Id, "D", out id)) return null;

            Payload data = message.Payload;
            if (data == null || !IsAllowed(data))
                return serializer.Serialize(new { id = message.Id, error = "账号请求地址无效" });

            int maxBody = data.Path == "/v1/workspace" ? 12 * 1024 * 1024 + 4096 : 262144;
            if (data.Body != null && ((data.Method != "POST" && data.Method != "PATCH") || Encoding.UTF8.GetByteCount(data.Body) > maxBody))
                return serializer.Serialize(new { id = message.Id, error = "账号请求内容无效" });

            using (var request = new HttpRequestMessage(new HttpMethod(data.Method), Server + data.Path))
            {
                request.Headers.CacheControl = new CacheControlHeaderValue { NoCache = true, NoStore = true };
                if (data.Body != null) request.Content = new StringContent(data.Body, Encoding.UTF8, "application/json");
                if (!String.IsNullOrEmpty(data.Token))
                {
                    if (data.Token.Length > 8192 || !Regex.IsMatch(data.Token, @"\A[A-Za-z0-9._~+/\-]+=*\z"))
                        return serializer.Serialize(new { id = message.Id, error = "账号凭证无效" });
                    request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", data.Token);
                }
                try
                {
                    using (HttpResponseMessage response = await Client.SendAsync(request))
                    {
                        string body = await response.Content.ReadAsStringAsync();
                        return serializer.Serialize(new { id = message.Id, status = (int)response.StatusCode, body = body });
                    }
                }
                catch (HttpRequestException) { }
                catch (OperationCanceledException) { }
                catch (InvalidOperationException) { }
            }
            return serializer.Serialize(new { id = message.Id, error = "账号服务器暂时连不上" });
        }

        private static bool IsAllowed(Payload data)
        {
            if (String.IsNullOrEmpty(data.Path) || String.IsNullOrEmpty(data.Method)) return false;
            string[] methods;
            if (Methods.TryGetValue(data.Path, out methods)) return Array.IndexOf(methods, data.Method) >= 0;
            return (data.Method == "DELETE" && Regex.IsMatch(data.Path, @"\A/v1/sessions/[A-Za-z0-9_-]+\z"))
                || (data.Method == "GET" && Regex.IsMatch(data.Path, @"\A/v1/workspace/[1-9][0-9]{0,15}\z"));
        }
    }
}
