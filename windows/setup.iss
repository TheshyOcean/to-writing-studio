[Setup]
#ifndef StudioAppId
#define StudioAppId "{{C6733117-927A-4BB8-A0C4-9487446B3DD1}"
#endif
#ifndef StudioAppName
#define StudioAppName "To Writing Studio"
#endif
AppId={#StudioAppId}
AppName={#StudioAppName}
AppVersion={#AppVersion}
AppPublisher=To Writing Studio
#ifndef AppBuild
#define AppBuild "0"
#endif
VersionInfoVersion={#AppVersion}.{#AppBuild}
VersionInfoDescription=To Writing Studio Setup
DefaultDirName={autopf}\To Writing Studio
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64os
ArchitecturesInstallIn64BitMode=x64os
MinVersion=10.0
OutputDir=build
OutputBaseFilename=To-Writing-Studio-Beta-V{#AppVersion}-Windows-x64-Setup
SetupIconFile={#AppIcon}
UninstallDisplayIcon={app}\To-Writing-Studio.exe
ChangesAssociations=yes
Compression=lzma2

[Languages]
Name: "chinesesimplified"; MessagesFile: "compiler:Languages\ChineseSimplified.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[Files]
Source: "{#AppFile}"; DestDir: "{app}"; DestName: "To-Writing-Studio.exe"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\{#StudioAppName}"; Filename: "{app}\To-Writing-Studio.exe"
Name: "{autodesktop}\{#StudioAppName}"; Filename: "{app}\To-Writing-Studio.exe"; WorkingDir: "{app}"

[Run]
Filename: "{app}\To-Writing-Studio.exe"; Description: "打开 To 写作工作台"; Flags: nowait postinstall skipifsilent
