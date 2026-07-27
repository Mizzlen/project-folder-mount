# Privacy

Project Folder Mount works locally and does not transmit data.

## Data processed

To provide its documented functionality, the plugin processes:

- the absolute path of a project directory selected by the user;
- the mount path relative to the current vault;
- the mount creation time; and
- files that Obsidian accesses through the mounted directory.

The mount path, project path, and creation time are stored locally in `.obsidian/plugins/project-folder-mount/data.json` inside the vault. The plugin does not read unrelated directories on its own.

## Network and telemetry

The plugin makes no network requests and includes no telemetry, analytics, advertisements, remote services, or automatic update mechanism.

## Deleting stored data

Unmount projects through the plugin, then disable or uninstall the plugin. You may delete its local `data.json` after all mounts have been removed. Deleting only `data.json` does not remove existing filesystem links.
