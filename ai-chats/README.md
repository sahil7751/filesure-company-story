# AI Chat Exports

This directory is reserved for **genuine, unedited AI conversation transcripts** exported directly using a chat-export browser extension for the FileSure submission.

No conversations are fabricated, rewritten, or replaced with summaries in this folder.

## Required Manual Exports

Export each original ChatGPT conversation as Markdown (`.md`) and save it directly inside `ai-chats/` using the filenames below:

| Expected Filename | Status | Contents |
| --- | --- | --- |
| `01-project-planning.md` | Pending manual export | Initial scoping, dataset audit planning, and architecture decisions |
| `02-development-and-implementation.md` | Pending manual export | Phase 1–2 implementation prompts and responses |
| `03-debugging-and-improvements.md` | Pending manual export | QA fixes, edge-case hardening, and refinement discussions |
| `04-final-testing-and-polishing.md` | Pending manual export | Deployment prep, README review, and final readiness audit |

Once the exported `.md` files are placed here, verify them locally and commit/push them to `origin/main`:

```powershell
git add ai-chats/*.md
git commit -m "Add exported AI conversation transcripts"
git push
```
