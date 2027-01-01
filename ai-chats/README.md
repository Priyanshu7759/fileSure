# AI chat exports

This folder holds the genuine AI conversation exports from building this project.

## What goes here

- The exported chat transcripts, exactly as the AI tool produced them.
- One file per conversation. Keep the tool's original export format (Markdown, JSON or text).

## Rules

- **Do not edit, trim or rewrite** an export. If a chat is too large or contains private data, note that in the commit message rather than changing the file.
- **Do not create** conversation files by hand or reconstruct them from memory. Every file here should come from the tool's own export function.
- Name files so they sort by date and are easy to match to a session, for example `2027-01-01-build-dashboard.md`.

## Adding an export

1. Export the conversation from the AI tool.
2. Copy the file into this folder.
3. Commit it with `git add ai-chats/<file>` and a message that names the session.
