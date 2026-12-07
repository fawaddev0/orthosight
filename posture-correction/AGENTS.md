# Agent Workspace Boundary

## Allowed filesystem scope

The workspace root is:

`C:\Users\user\Downloads\AI-Squat-and-Push-up-Coach-main\AI-Squat-and-Push-up-Coach-final\orthosight\posture-correction`

Agents may access only this directory and its descendants. This restriction applies to every tool, command, script, subprocess, and delegated agent.

- Do not read, list, search, create, edit, move, rename, or delete files or directories outside the workspace root.
- Do not inspect parent or sibling directories, other repositories, home directories, system directories, credentials, or external configuration files.
- Before accessing a path, resolve it to its canonical absolute location and confirm it is the workspace root or a descendant. Reject paths that escape through `..`, symbolic links, junctions, reparse points, or other redirections.
- Keep command working directories, search roots, output files, temporary files, logs, and caches inside the workspace root. Do not run commands that access external filesystem locations as a side effect.
- Do not bypass this boundary with another tool, shell, process, elevated permission request, or delegated agent.
- If completing a task requires access outside this boundary, stop that portion of the task and explain the limitation. Do not access the external location unless the user explicitly revises this restriction.

This file is an agent instruction, not an operating-system sandbox. Enforce the same boundary through tool permissions or filesystem sandbox settings when available. Higher-priority system and developer instructions still take precedence.

## Project rules

- Treat all `layer*.json` datasets as read-only. Never edit, overwrite, rename, reformat, or delete them; use read-only file access in code.
- Do not introduce `typing.Any` in Python or the `any` type in TypeScript.
- Follow applicable instructions in descendant `AGENTS.md` files while preserving this workspace boundary.
- Keep backend, web, and mobile code within their respective service boundaries. Do not import frontend files into the backend or vice versa.
- Keep web and mobile API types aligned with the backend OpenAPI specification. Preserve the `/api/v1/web` and `/api/v1/mobile` route division.
