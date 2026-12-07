# To Writing Studio · Windows

Windows 与 macOS 使用 `desktop` 分支上的同一套工作台资源。构建脚本从 `studio.js` 读取版本号。Windows 通过 WebView2 运行离线工作台，并复用 To Account 的桌面客户端接口。「版本与更新」可以打开 GitHub 发布页。

## Windows x64 构建

需要 Windows 10 或 11、.NET Framework 4.6.2 或更新版本，以及解压后的 Microsoft.Web.WebView2 1.0.3800.47 SDK。运行需要 Microsoft Edge WebView2 Runtime。

```powershell
.\windows\build.ps1 -SdkPath '解压后的 WebView2 SDK 路径'
.\windows\build.ps1 -SdkPath '解压后的 WebView2 SDK 路径' -InstallerCompiler 'Inno Setup 7 的 ISCC.exe 路径'
```

产物位于 `windows/build`。安装包为当前用户安装，并创建桌面和开始菜单快捷方式。免安装版可直接运行。两个版本共用 `%LOCALAPPDATA%\To Writing Studio\profile`，卸载保留书稿和设置。
