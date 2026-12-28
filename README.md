<p align="center"><img src="build/icon.svg" width="96" alt=""></p>
<h1 align="center">Tiknot</h1>
<p align="center"><b>Tick it, done.</b><br>Short notes with reminders, for your desktop.</p>
<p align="center"><a href="https://tiknot.onlinecs.org">Website</a> · <a href="README.tr.md">Türkçe</a></p>
<p align="center"><a href="https://github.com/anilacar34/tiknot/actions/workflows/build.yml"><img src="https://github.com/anilacar34/tiknot/actions/workflows/build.yml/badge.svg" alt="Build"></a></p>

![Tiknot with the light theme](docs/light.png)

Tiknot is a to-do list where every item can hold a real note. Give it a title, a priority and a reminder, write as much as you need inside, and tick it off when it is done.

## Features

- **To-dos and notes, side by side:** things to finish go in one list, things to keep go in the other. Notes live in folders and copy with one click.
- **Reminders:** in an hour, tomorrow, in any number of days, or on an exact date. They can repeat daily, on weekdays, weekly or monthly. They arrive as desktop notifications while Tiknot runs or waits in the system tray.
- **Four priorities:** low, medium, high and critical, each with its own color on the card, the tab and the page.
- **A clean editor:** headings, checklists, tables, quotes and code blocks with syntax highlighting. Markdown shortcuts work as you type.
- **Quick note:** `tiknot --quick` opens a small window from anywhere. Bind it to a shortcut in your system settings (Windows and macOS: turn it on in Settings).
- **Pins, multi-select and trash:** keep notes at the top, act on many at once, and bring back what you deleted.
- **Links:** attach a Jira issue or any web page. It shows as `PROJ-123` or as the full address.
- **Workspaces and tabs:** keep work and personal notes apart, each with its own open tabs.
- **Search:** looks through every workspace. Completed notes are left out unless you ask for them.
- **20 themes:** 8 light and 12 dark, or follow the system.
- **English and Turkish.**
- **Local:** no account and no sync. Your notes stay in one file on your computer.

| Upcoming reminders | Themes |
| --- | --- |
| ![Upcoming reminders grouped by day](docs/reminders.png) | ![Theme picker in the settings](docs/themes.png) |

![Tiknot with a dark theme](docs/dark.png)

## Install

| System | File | First start |
| --- | --- | --- |
| Linux | [tiknot-linux-x64.AppImage](https://github.com/anilacar34/tiknot/releases/latest/download/tiknot-linux-x64.AppImage) | `chmod +x` the file, then run it |
| Windows 10 and 11 | [tiknot-windows-x64.exe](https://github.com/anilacar34/tiknot/releases/latest/download/tiknot-windows-x64.exe) | "Windows protected your PC" → **More info** → **Run anyway** |
| macOS (Intel and Apple silicon) | [tiknot-macos.dmg](https://github.com/anilacar34/tiknot/releases/latest/download/tiknot-macos.dmg) | System Settings → Privacy & Security → **Open Anyway** |

Tiknot is not signed with a paid developer certificate, which is why Windows and macOS ask the first time. GitHub builds every file from this source and starts it before publishing; checksums are in [SHA256SUMS](https://github.com/anilacar34/tiknot/releases/latest/download/SHA256SUMS). On macOS, use `Cmd` instead of `Ctrl` in the shortcuts below (switching tabs stays `Ctrl` `Tab`).

## Shortcuts

| Keys | Action |
| --- | --- |
| `Ctrl` `N` | New note |
| `Ctrl` `S` | Save the new note |
| `Ctrl` `F` | Search |
| `Ctrl` `P` | Go to a note by name |
| `Ctrl` click, `Shift` click | Select several notes |
| `/` | Add a block while writing |
| `Ctrl` `W` | Close the tab |
| `Ctrl` `Tab` | Next tab (`Shift` for the previous one) |
| `Ctrl` `\` | Show or hide the note list |
| `Ctrl` `,` | Settings |

Right-click a note or a tab for more.

## Your data

Notes are kept in a SQLite file, `notes.db`, in `~/.config/Tiknot` on Linux, `%APPDATA%\Tiknot` on Windows and `~/Library/Application Support/Tiknot` on macOS. Updating the app never touches it. **Settings → Export** saves everything, or only the to-dos, notes and folders you pick, to a single file. **Import** reads that file or a Markdown (`.md`) file, and never deletes the notes you already have.

## Development

Needs [Node.js](https://nodejs.org) 24.15 or newer.

```bash
npm install
npm run dev        # run with live reload
npm test           # unit tests
npm run typecheck
npm run dist       # build the package for your system into dist/
```

Built with Electron, Vue 3, TypeScript and TipTap. Interface texts live in `src/shared/i18n.ts`: the Turkish text is the key, and a test fails if its English translation is missing.

## License

[MIT](LICENSE). The bundled fonts, Baloo 2 and Comic Relief, are under the SIL Open Font License; see [licenses](licenses).
