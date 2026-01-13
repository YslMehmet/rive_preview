# Rive Animation Preview Extension

A VS Code/Cursor extension that allows you to preview Rive animations directly in the editor.

## Features

- 🎨 Preview `.riv` files directly in VS Code/Cursor
- ▶️ Play, pause, and reset controls
- 🔄 Auto-updates when the file changes
- 📱 Responsive canvas sizing

## Installation

1. Clone this repository
2. Run `npm install` to install dependencies
3. Press `F5` to open a new Extension Development Host window
4. In the new window, open a `.riv` file
5. Right-click the file and select "Open Rive Preview" or use the command palette

## Usage

### Opening a Preview

1. **Right-click method**: Right-click on a `.riv` file in the explorer and select "Open Rive Preview"
2. **Command palette**: Press `Cmd+Shift+P` (Mac) or `Ctrl+Shift+P` (Windows/Linux) and type "Open Rive Preview"
3. **Editor title**: Click the preview icon in the editor title bar when viewing a `.riv` file

### Controls

- **Play**: Start or resume the animation
- **Pause**: Pause the animation
- **Reset**: Reset the animation to the beginning and play

## Development

### Building

```bash
npm run compile
```

### Watching for Changes

```bash
npm run watch
```

### Packaging

```bash
npm install -g vsce
vsce package
```

## Requirements

- VS Code version 1.74.0 or higher
- Node.js 16.x or higher

## Extension Settings

This extension does not add any VS Code settings at this time.

## Known Issues

- Large animation files may take a moment to load
- Some complex Rive features may not be fully supported

## Release Notes

### 0.1.0

Initial release of Rive Preview extension
- Basic preview functionality
- Play/pause/reset controls
- Auto-refresh on file changes

## License

MIT
