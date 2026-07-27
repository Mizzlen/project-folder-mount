# Security policy

## Supported version

Security fixes are provided for the latest released version.

## Reporting a vulnerability

Please use GitHub's **Security → Report a vulnerability** private reporting feature when available. Include the affected version, operating system, reproduction steps, and expected impact.

If private reporting is unavailable, open a minimal public issue without sensitive paths, personal information, exploit details, or project contents, and ask the maintainer for a private contact channel.

Do not include a real vault path or project path in screenshots or logs without redacting personal information.

## Filesystem safety model

Mounted files are real external project files. The plugin verifies a recorded link before its own unmount operation and removes only that link. It cannot change how native Obsidian commands or other plugins edit and delete files exposed through a mount.
