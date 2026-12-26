# Repository Development Instructions

- Develop and make changes in the `development` branch of this repository.
- The primary repository is `lovwyr/obsidian-post-webhook`.
- The GitHub Wiki is maintained in the separate `lovwyr/obsidian-post-webhook.wiki` repository on its `master` branch.
- Create or update Wiki pages in the Wiki repository, not in the source repository; link to Wiki pages using their GitHub Wiki URLs.
- Create GitHub issues in `lovwyr/obsidian-post-webhook`, not in `Masterb1234/obsidian-post-webhook`.
- Point pull requests and commit references to `lovwyr/obsidian-post-webhook` unless the user explicitly requests otherwise.
- Target the `development` branch for ongoing development work.
- Before starting work, verify that the current branch is `development` and the `origin` remote points to `lovwyr/obsidian-post-webhook`.
- Commit changes with a clear message and push the `development` branch to `origin` unless the user asks not to push.
- Do not merge or change `main` without an explicit request.
- All releases built from `development` must use a beta tag in SemVer format, for example `1.3.0-beta.1`.
- GitHub releases from `development` must be marked as prereleases.
- Stable releases must use the plain package/manifest version, for example `1.3.0`, and must originate from `main`.
- Before creating any release, update `manifest.json` to the release version and keep it consistent with the package and release tag; development releases must use the matching beta version.
