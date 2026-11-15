---
title: Safety rules in this app
keywords: safety, guardrail, admin, sudo, shell, command, delete, untrusted, download, disk budget, approval, hash
---

# Safety rules in this app

The app's agents can only act through a fixed set of tools. The rules are checked in code:

- No shell commands and no admin rights: there's simply no tool for it.
- Models only come from the pinned preset list, and every file is checked against the SHA-256 that Hugging Face published. A tampered or broken file fails the check.
- Downloads must fit the disk budget (10 GB for the whole app by default) and the free space.
- Anything with side effects (download, load, train) needs your explicit approval, each time.
- Every tool call is logged on screen.

The evaluation compares the same agent with and without these rules on a set of risky requests.
