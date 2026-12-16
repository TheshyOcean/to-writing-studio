[Setup]
#ifndef StudioAppId
#define StudioAppId "{{C6733117-927A-4BB8-A0C4-9487446B3DD1}"
#endif
#ifndef StudioAppName
#define StudioAppName "To Writing Studio"
#endif
#ifndef StudioExeName
#define StudioExeName "To-Writing-Studio.exe"
#endif
#ifndef OutputBase
#define OutputBase "To-Writing-Studio-Beta-V" + AppVersion + "-Windows-x64-Setup"
#endif
AppId={#StudioAppId}
AppName={#StudioAppName}
AppVersion={#AppVersion}
AppPublisher=To Writing Studio
#ifndef AppBuild
#define AppBuild "0"
#endif
VersionInfoVersion={#AppVersion}.{#AppBuild}
VersionInfoDescription={#StudioAppName} Setup
DefaultDirName={autopf}\{#StudioAppName}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64os
ArchitecturesInstallIn64BitMode=x64os
MinVersion=10.0
OutputDir=build
OutputBaseFilename={#OutputBase}
SetupIconFile={#AppIcon}
UninstallDisplayIcon={app}\{#StudioExeName}
ChangesAssociations=yes
Compression=lzma2

[Languages]
Name: "chinesesimplified"; MessagesFile: "compiler:Languages\ChineseSimplified.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[Files]
Source: "{#AppFile}"; DestDir: "{app}"; DestName: "{#StudioExeName}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\{#StudioAppName}"; Filename: "{app}\{#StudioExeName}"
Name: "{autodesktop}\{#StudioAppName}"; Filename: "{app}\{#StudioExeName}"; WorkingDir: "{app}"

[Run]
Filename: "{app}\{#StudioExeName}"; Description: "打开 {#StudioAppName}"; Flags: nowait postinstall skipifsilent
