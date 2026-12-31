# ABG Clipboard 2.6

A local Windows clipboard history manager for 8GadgetPack. Original ABG implementation; no third-party gadget DLL or UI code. The gadget displays just the active clipboard item, navigation actions and the existing 15 themes (including Random rotation every 10 minutes).

## Upgrade
1. Exit the existing helper from the system tray (Exit ABG Clipboard). If you need to keep session history, first enable Restore on startup in the old gadget and save.
2. Extract this ZIP into a permanent folder (not a temporary download folder). Open `helper`, run `Build.cmd`, and run the resulting `ABGClipboard.exe`. The build uses Windows' .NET Framework compiler; no admin or network needed.
3. Remove the old gadget instance, install `ABG-Clipboard-2.6.gadget`, and add it to the sidebar. The helper still uses protocol 4, so the 2.4 and 2.5 gadgets are also compatible; update the gadget if you want its installed version to read 2.6.
4. Keep `%LOCALAPPDATA%\ABGClipboard2` to retain your preferences and optionally restored history. Do not run two helper versions at once. Remove any old manual startup shortcut if you enable the new startup option.

## Helper
Right-click the ABG logo in the notification area:
- **Search history** (also double-click the tray icon): type any part of text, file/folder paths or item type. Choose an entry and click Copy or press Enter. Its contents become the actual Windows clipboard. Images can be previewed; image search is by type, not OCR. Delete removes the selected history item (text, image or file/folder reference) without closing the window. Delete also works from the keyboard while the history list has focus. If the item is active on the Windows clipboard, the helper replaces or clears it before removing it. Deleting a file/folder reference does not delete the actual files. Close or Esc closes the window without copying anything.
- **Settings**: Start with Windows, Pause clipboard capture, and Quick Paste. Startup is opt-in and registers only the current user's executable path using the Windows Run registry key. Disable it before moving or removing the helper, or re-enable it from the new location.
- **Pause capture**: leaves existing entries available but stops recording new clipboard changes. Resuming does not capture the item that was copied during the pause.
- **Clear history**: clears all ABG entries (including pinned entries) and clears the Windows clipboard if an ABG-managed entry is active.
- **Exit ABG Clipboard**: closes the helper.

## Quick Paste
Press **Alt+Shift+V** (the new default) while the destination app is focused. A searchable window opens near the pointer. Type a search, use Up/Down to choose an item, then Enter or Paste. The helper restores the actual clipboard item and attempts Ctrl+V into the original foreground window. Esc cancels. If focus cannot be safely restored, the clipboard has changed, or the destination blocks simulated input, paste manually after checking the clipboard. No automatic paste occurs until an item is explicitly chosen. The shortcut is enabled by default and can be disabled in helper Settings; a registration conflict is reported in Settings. Click the shortcut field and press a new combination, or use the modifier checkboxes and key dropdown if another application intercepts the keypress. Supported keys: Ctrl/Alt (at least one), optional Shift, plus A–Z, 0–9, F1–F11, Space, Insert, Home, End, Page Up or Page Down. Windows-key shortcuts are not supported here. Default restores Alt+Shift+V. Save checks actual Windows hotkey registration; if the replacement is unavailable, the existing registration and saved settings remain unchanged. Upgrading 2.4 automatically uses the new default without resetting other preferences. Elevated apps and some custom controls can block simulated paste.

## Gadget
- Only the selected item is shown; the preview uses the remaining height. Up/Down activate older/newer history entries directly; the star pins, X deletes, pause toggles capture. No duplicate mini-list.
- Selecting writes to the actual Windows clipboard first. Wait for Ready before pasting. Delete replaces an active item with an adjacent entry before removing it; deleting the last managed item clears the clipboard.
- The gear opens appearance/history/shortcut settings at the same gadget size. Themes and fixed 130px width are preserved.
- Text, formatted HTML/RTF, images and file/folder paths are supported. File entries restore copies, not cuts or file contents. The full stored item is pasted even if its preview is shortened.
- New external clipboard data invalidates the previous active selection; an unrelated item is not displayed as ready to paste.
- The original Windows clipboard history and other clipboard managers are separate.

## Windows acceptance checks
1. Build, start helper, verify branded icon in Explorer and tray.
2. Enable Start with Windows, sign out/in and check the helper starts once; disable and verify it no longer starts.
3. Copy Alpha, Beta, Gamma; navigate using gadget arrows and paste with Ctrl+V. Delete selected Beta and verify it cannot be pasted from ABG. Delete final managed item and verify the clipboard is empty.
4. Pause, copy an unrelated text, resume: it must not be added retroactively. Copy a fresh text and verify capture resumes.
5. Search for a partial word, select with Enter, paste manually into Notepad. Search full file path; preview an image.
6. Open Quick Paste from Notepad; search and choose, verify the item is inserted in Notepad. Esc must not change the clipboard. Repeat with an image/file in suitable apps. Test shortcut conflicts and verify disabling it works.
7. In helper Settings, record another shortcut and save; verify the old shortcut no longer opens ABG and the new one does. Use the dropdown controls to select a known occupied shortcut; Save must report the conflict without changing the previous shortcut. Restart the helper and confirm the custom choice persists. Click Default and save to restore Alt+Shift+V.
8. Verify History Close and Esc dismiss the modeless window, and repeat after reopening. Select a filtered entry, Delete it, and confirm only that entry disappears; verify the active clipboard replacement and final-item clearing. Try Delete while the search field is focused: it must only edit the query. Change a Settings checkbox, click Cancel or Esc, reopen and verify unsaved changes were discarded.
9. Open helper settings and gadget settings separately; change themes and sizes without widening the sidebar.

## Privacy and compatibility
No network requests. Optional restored history uses Windows DPAPI. Local runtime state includes plaintext previews and temporary thumbnails; hide preview is visual only. Pause capture before copying sensitive information. The helper is unsigned; do not disable your antivirus if it raises an alert. Build and real clipboard/foreground behavior must be tested on Windows. JavaScript regression tests can be run from the source tree with Node.js.
