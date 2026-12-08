# Desktop release policy

Release the macOS client and the desktop web app together. Each desktop release must publish its browser-compatible changes to the GitHub Pages source branch, `main`, using the same version shown by the macOS client. Keep the signed Mac update feed and the desktop web entry point in the same release checklist.

Before calling a desktop release complete, verify the installed or packaged Mac version and the live desktop web version. Check that the visible changes work at both entry points. The mobile app uses its own release schedule and version.

For every Mac release, sign the ARM64 archive, any deltas, and `updates/macos-arm64.xml` with the existing Sparkle release key. Publish the verified artifacts to GitHub Releases and Railway before the appcast goes live. Keep signing keys in the release Mac's Keychain. A candidate DMG from GitHub Actions requires this signing step before existing installations can update. Check that the previous Mac version can discover the signed update and that the live desktop page shows the same version.
