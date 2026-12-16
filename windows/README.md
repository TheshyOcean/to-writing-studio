# To Writing Studio · Windows

Windows 与 macOS 使用 `main` 分支上的同一套工作台资源。构建脚本从 `studio.js` 读取版本号。Windows 通过 WebView2 运行离线工作台，并复用 To Account 的桌面客户端接口。

应用启动后会检查更新，也可在「版本与更新」中手动检查。可兼容的网页资源在应用内下载、验证并重新载入。程序本身升级时，安装版会打开已验证的安装包，免安装版会打开已下载的新版程序。已有的旧 Windows 客户端需要先换用包含应用内更新功能的版本。

## Windows x64 构建

需要 Windows 10 或 11、.NET Framework 4.6.2 或更新版本，以及解压后的 Microsoft.Web.WebView2 1.0.3800.47 SDK。运行需要 Microsoft Edge WebView2 Runtime。

```powershell
.\windows\build.ps1 -SdkPath '解压后的 WebView2 SDK 路径'
.\windows\build.ps1 -SdkPath '解压后的 WebView2 SDK 路径' -InstallerCompiler 'Inno Setup 7 的 ISCC.exe 路径'
```

产物位于 `windows/build`。安装包为当前用户安装，并创建桌面和开始菜单快捷方式。免安装版可直接运行。两个版本共用 `%LOCALAPPDATA%\To Writing Studio\profile`，卸载保留书稿和设置。

## 发布 Windows 更新

构建时通过 `-NativeRevision` 和 `-WebRevision` 指定递增的更新序号。脚本和样式更新可只递增网页资源序号。宿主程序、字体、背景或供应商资源发生变化时，应递增宿主程序序号。

构建后，在持有原发布密钥并已登录 GitHub CLI 的 Windows 账号下，用 PowerShell 7 运行 `windows/publish-update.ps1`。脚本用该账号加密保存的私钥签署更新清单，校验版本化的安装包和资源包都已上传，再切换 `windows-latest` 的更新清单。仅发布网页资源时加 `-WebOnly`，脚本会保留上一份签名清单中的宿主程序包。保持仓库中的更新公钥与原发布密钥配对，现有客户端才能验证新版本。

签名后可运行 `windows/tests/verify-windows-update.ps1`，在临时目录验证热更新。发布后加 `-Live`，可同时验证线上清单和资源下载。

## 独立开发者通道（Windows Dev）

开发者版在 `dev` 分支维护，与正式版完全隔离：

- 应用名与安装目录：`To Writing Studio Dev`（独立 `AppId`、`%LOCALAPPDATA%\To Writing Studio Dev` 数据目录，与正式版共存不串书稿）
- 更新通道：`windows-x64-dev` → GitHub Release `windows-dev`（预发布，正式版客户端只校验 `windows-x64` 与 `windows-latest`，绝不会收到任何开发者更新）
- 一键推送开发者更新：
  - 首次或修改宿主/背景/字体资源时：`pwsh .\windows\push-dev.ps1 -Native`
  - 日常前端界面热更新：`pwsh .\windows\push-dev.ps1`
