using System;
using System.IO;
using System.Net;
using System.Threading;
using System.Web.Script.Serialization;
using ToWritingStudio;

internal static class VerifyWindowsUpdate
{
    private static void Assert(bool condition, string message)
    {
        if (!condition) throw new Exception(message);
    }

    private static void Reject(Action action)
    {
        try { action(); }
        catch (InvalidDataException) { return; }
        throw new Exception("Invalid update was accepted");
    }

    private static void Main(string[] args)
    {
        ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
        string fixture = args[0];
        string bundle = Path.Combine(fixture, "original");
        string profile = Path.Combine(fixture, "profile");
        Directory.CreateDirectory(Path.Combine(bundle, "vendor"));
        Directory.CreateDirectory(profile);
        File.WriteAllText(Path.Combine(bundle, "vendor", "fixture.txt"), "bundled");
        File.WriteAllText(Path.Combine(profile, "draft.txt"), "preserved");
        var updater = new WindowsUpdates(fixture, bundle);
        string source = File.ReadAllText(args[1]);
        var signed = updater.ReadManifest(source);
        Assert(updater.CompatibleWeb(signed.Data), "Valid release is incompatible");
        Assert(updater.ActiveWeb().Item1 == 0 && updater.ActiveWeb().Item2 == bundle, "Unexpected boot resource");

        var serializer = new JavaScriptSerializer();
        var bad = serializer.Deserialize<WindowsUpdates.Envelope>(source);
        byte[] changed = Convert.FromBase64String(bad.Payload);
        changed[0] ^= 1;
        bad.Payload = Convert.ToBase64String(changed);
        Reject(() => updater.ReadManifest(serializer.Serialize(bad)));
        string corrupt = Path.Combine(fixture, "wrong.zip");
        File.WriteAllText(corrupt, "wrong");
        Reject(() => updater.InstallWeb(signed, corrupt, CancellationToken.None));
        Assert(updater.ActiveWeb().Item1 == 0, "Bad archive changed active resources");

        string webArchive = args[2];
        if (args.Length > 3 && args[3] == "live")
        {
            var online = updater.CheckAsync(CancellationToken.None).GetAwaiter().GetResult();
            Assert(online.Data.Web.Sha256 == signed.Data.Web.Sha256, "Live manifest does not match the release");
            signed = online;
            webArchive = updater.DownloadAsync(online.Data.Web, CancellationToken.None, null).GetAwaiter().GetResult();
        }
        Assert(WindowsUpdates.MatchesAsset(webArchive, signed.Data.Web), "Hot download checksum mismatch");
        string path = updater.InstallWeb(signed, webArchive, CancellationToken.None);
        Assert(File.Exists(Path.Combine(path, "desktop.html")), "Hot update did not install the new web entry");
        Assert(File.ReadAllText(Path.Combine(path, "vendor", "fixture.txt")) == "bundled", "Hot update removed a bundled resource");
        Assert(File.ReadAllText(Path.Combine(profile, "draft.txt")) == "preserved", "Hot update touched writing data");
        var reopened = new WindowsUpdates(fixture, bundle);
        Assert(reopened.ActiveWeb().Item1 == signed.Data.WebRevision && reopened.ActiveWeb().Item2 == path, "Next launch did not retain the verified update");
        Assert(reopened.InstallWeb(signed, webArchive, CancellationToken.None) == path, "Retry did not reuse the installed update");
        Console.WriteLine("Signature, corrupt data rejection, hot application, profile preservation, restart and retries passed.");
    }
}
