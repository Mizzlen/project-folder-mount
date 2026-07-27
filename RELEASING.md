# Release checklist

1. Run `npm test`.
2. Update the version in `manifest.json` and `package.json`.
3. Add the version-to-minimum-app-version entry in `versions.json`.
4. Move the relevant notes from `Unreleased` to a dated section in `CHANGELOG.md`.
5. Run `./scripts/package-release.ps1` on Windows.
6. Test the generated ZIP in a temporary Obsidian vault.
7. Commit the release changes and create a Git tag matching the version, for example `1.0.0`.
8. Create a GitHub Release and upload the generated ZIP plus the individual `main.js`, `manifest.json`, and `styles.css` files from `dist/`.

Never include `data.json`, local vault paths, or test vault contents in a release.
