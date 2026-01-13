# Installing Rive Preview Extension Locally in Cursor

## Method 1: Install from VSIX (Recommended)

1. **Package the extension:**
   ```bash
   npm install -g @vscode/vsce
   cd /Users/mehmetuysal/Programming/projects/rive_preview
   vsce package --allow-missing-repository
   ```
   This will create a `.vsix` file in the project directory.

2. **Install in Cursor:**
   - Open Cursor
   - Press `Cmd+Shift+P` (Mac) or `Ctrl+Shift+P` (Windows/Linux)
   - Type "Extensions: Install from VSIX..."
   - Select the `.vsix` file that was created
   - Restart Cursor if prompted

## Method 2: Symlink to Extensions Folder (Development)

1. **Find Cursor's extensions folder:**
   - Mac: `~/.cursor/extensions/`
   - Windows: `%USERPROFILE%\.cursor\extensions\`
   - Linux: `~/.cursor/extensions/`

2. **Create a symlink:**
   ```bash
   ln -s /Users/mehmetuysal/Programming/projects/rive_preview ~/.cursor/extensions/rive-preview
   ```

3. **Reload Cursor:**
   - Press `Cmd+Shift+P` (Mac) or `Ctrl+Shift+P` (Windows/Linux)
   - Type "Developer: Reload Window"

## Method 3: Copy to Extensions Folder

1. **Copy the extension folder:**
   ```bash
   cp -r /Users/mehmetuysal/Programming/projects/rive_preview ~/.cursor/extensions/rive-preview
   ```

2. **Install dependencies:**
   ```bash
   cd ~/.cursor/extensions/rive-preview
   npm install
   npm run compile
   ```

3. **Reload Cursor** (same as Method 2, step 3)

## After Installation

- Right-click any `.riv` file in the explorer
- Select "Open Rive Preview"
- Or use Command Palette: `Cmd+Shift+P` → "Open Rive Preview"
