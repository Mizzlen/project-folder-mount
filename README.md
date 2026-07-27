# Project Folder Mount

[简体中文](README.zh-CN.md)

Project Folder Mount is a desktop-only community plugin that mounts an external project directory into the native Obsidian file explorer. The project remains in its original location; the plugin creates a directory junction on Windows or a directory symbolic link on macOS and Linux.

> [!IMPORTANT]
> Files shown under a mounted directory are the real project files. Editing or deleting them in Obsidian edits or deletes the corresponding files in the project.

This is an unofficial community plugin and is not affiliated with or endorsed by Obsidian.

## Features

- Command: **Mount project folder at vault root**
- Command: **Mount project folder at current file location**
- Native file explorer context-menu actions for mounting and unmounting
- Preserves all native context-menu items, including **New folder**
- Verifies the link type and target before unmounting
- Rejects overlapping vault/project paths to prevent recursive file trees
- Rejects nested mounts inside an already mounted project
- Settings page for viewing and removing recorded mounts

The current interface strings are in Simplified Chinese. Contributions adding localization are welcome.

## Installation

### Manual installation

1. Download `main.js`, `manifest.json`, and `styles.css` from the latest GitHub release.
2. Create `<your-vault>/.obsidian/plugins/project-folder-mount/`.
3. Copy the three files into that directory.
4. In Obsidian, open **Settings → Community plugins**, reload the plugin list, and enable **Project Folder Mount**.

You can also extract the release ZIP directly under `.obsidian/plugins/`.

## Usage

Open the command palette and run one of the mount commands, or right-click a folder in the native file explorer and choose the mount action. Select an existing project directory and provide the name that should appear in the file tree.

To remove a mount, right-click its root folder and choose **Unmount project folder (keep original folder)**. Unmounting removes only the link after verifying it still points to the recorded target.

## Filesystem access and privacy

Access outside the vault is the core purpose of this plugin: it needs to create and remove a directory link in the vault and read/write the mounted project files when Obsidian accesses them.

- No network requests
- No telemetry or analytics
- No advertisements
- No automatic update mechanism
- Mount metadata is stored locally in the plugin's `data.json`
- Stored metadata contains the vault-relative mount path, the absolute project path, and the creation time

See [PRIVACY.md](PRIVACY.md) for the complete privacy statement.

## Safety and limitations

- The plugin refuses to unmount an entry if it is no longer a symbolic link or if its target has changed.
- The plugin never recursively deletes a mount during its own unmount operation.
- Native Obsidian actions still operate on real mounted files. Back up important projects and review paths before deleting anything.
- Obsidian Sync, mobile devices, and some cloud-sync services do not reliably support directory junctions or symbolic links.
- Network shares may not support Windows junctions. Windows symbolic links may require Developer Mode or additional privileges.
- This plugin is desktop-only and requires Obsidian 1.5.0 or later.

## Development

The distributed `main.js` is readable source code and has no bundled third-party dependencies. Node.js 18 or later is sufficient for repository validation.

```sh
npm test
```

On Windows, create release assets with:

```powershell
./scripts/package-release.ps1
```

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. Please report security-sensitive issues using the process in [SECURITY.md](SECURITY.md).

## License

Released under the [MIT License](LICENSE).
