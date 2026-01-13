import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';

export class RivePreviewProvider implements vscode.TextDocumentContentProvider {
    public static readonly viewType = 'rivePreview';

    private static _instance: RivePreviewProvider;
    private static _panels: Map<string, vscode.WebviewPanel> = new Map();

    public static async createOrShow(extensionUri: vscode.Uri, resource: vscode.Uri) {
        const column = vscode.window.activeTextEditor
            ? vscode.window.activeTextEditor.viewColumn
            : undefined;

        const resourceKey = resource.toString();
        let panel = this._panels.get(resourceKey);

        if (panel) {
            panel.reveal(column);
            // Reload the file data
            await this.loadFileData(panel, resource);
            return;
        }

        panel = vscode.window.createWebviewPanel(
            RivePreviewProvider.viewType,
            `Rive Preview: ${path.basename(resource.fsPath)}`,
            column || vscode.ViewColumn.Beside,
            {
                enableScripts: true,
                localResourceRoots: [extensionUri],
                retainContextWhenHidden: true,
                enableCommandUris: false
            }
        );

        // Set up message handler before loading HTML
        panel.webview.onDidReceiveMessage(
            async message => {
                if (message.command === 'requestFileData') {
                    await this.loadFileData(panel!, resource);
                }
            },
            null,
            []
        );

        panel.webview.html = this._getHtmlForWebview(panel.webview, extensionUri, resource);
        this._panels.set(resourceKey, panel);

        // Load file data after panel is created
        await this.loadFileData(panel, resource);

        panel.onDidDispose(() => {
            this._panels.delete(resourceKey);
        });

        // Handle file changes
        const watcher = vscode.workspace.createFileSystemWatcher(resource.fsPath);
        watcher.onDidChange(async () => {
            if (panel && panel.visible) {
                await this.loadFileData(panel, resource);
            }
        });

        panel.onDidDispose(() => {
            watcher.dispose();
        });
    }

    private static async loadFileData(panel: vscode.WebviewPanel, resource: vscode.Uri) {
        try {
            const fileData = await vscode.workspace.fs.readFile(resource);
            const base64 = Buffer.from(fileData).toString('base64');
            const dataUri = `data:application/octet-stream;base64,${base64}`;
            panel.webview.postMessage({
                command: 'loadFile',
                dataUri: dataUri
            });
        } catch (error) {
            // Silently fail
        }
    }

    public static update(uri: vscode.Uri) {
        const resourceKey = uri.toString();
        const panel = this._panels.get(resourceKey);
        if (panel) {
            panel.webview.postMessage({ type: 'update', uri: uri.toString() });
        }
    }

    private static _getHtmlForWebview(
        webview: vscode.Webview,
        extensionUri: vscode.Uri,
        resource: vscode.Uri
    ): string {

        const csp = [
            "default-src 'none'",
            "script-src 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net",
            "style-src 'unsafe-inline'",
            "img-src data: https: blob:",
            "connect-src data: https: blob: vscode-webview:"
        ].join('; ');

        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="Content-Security-Policy" content="${csp}">
    <title>Rive Preview</title>
    <style>
        body {
            margin: 0;
            padding: 20px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            background: var(--vscode-editor-background);
            color: var(--vscode-editor-foreground);
            font-family: var(--vscode-font-family);
        }
        .container {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 20px;
            width: 100%;
            max-width: 800px;
        }
        .controls {
            display: flex;
            gap: 10px;
            flex-wrap: wrap;
            justify-content: center;
        }
        button {
            padding: 8px 16px;
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-size: 14px;
        }
        button:hover {
            background: var(--vscode-button-hoverBackground);
        }
        button:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }
        #rive-canvas {
            border: 1px solid var(--vscode-panel-border);
            border-radius: 8px;
            background: transparent;
            cursor: pointer;
        }
        #rive-canvas:hover {
            cursor: pointer;
        }
        .info {
            text-align: center;
            color: var(--vscode-descriptionForeground);
            font-size: 12px;
        }
        .error {
            color: var(--vscode-errorForeground);
            padding: 20px;
            text-align: center;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="controls">
            <button id="reset-btn">Play</button>
        </div>
        <canvas id="rive-canvas"></canvas>
    </div>

    <script>
        window.vscode = acquireVsCodeApi();
    </script>
    <script src="https://cdn.jsdelivr.net/npm/@rive-app/canvas@2.4.0/rive.min.js"></script>
    <script>
        let riveInstance = null;
        let artboard = null;
        let stateMachineInputs = [];
        const canvas = document.getElementById('rive-canvas');
        const resetBtn = document.getElementById('reset-btn');

        // Set canvas size
        function resizeCanvas() {
            const maxWidth = Math.min(800, window.innerWidth - 40);
            canvas.width = maxWidth;
            canvas.height = maxWidth * 0.75; // 4:3 aspect ratio
        }

        resizeCanvas();
        window.addEventListener('resize', resizeCanvas);

        // Load Rive animation from data URI
        async function loadAnimation(dataUri) {
            try {
                
                // Clean up previous instance
                if (riveInstance) {
                    riveInstance.cleanup();
                    riveInstance = null;
                }
                
                if (!dataUri) {
                    return;
                }
                
                // Convert data URI to ArrayBuffer
                const response = await fetch(dataUri);
                const arrayBuffer = await response.arrayBuffer();
                
                // Initialize Rive with ArrayBuffer directly (avoids CSP blob: issues)
                // When loaded via script tag, check for Rive in different namespaces
                const RiveClass = window.Rive || (window.rive && window.rive.Rive);
                const LayoutClass = window.Layout || (window.rive && window.rive.Layout);
                const FitEnum = window.Fit || (window.rive && window.rive.Fit);
                const AlignmentEnum = window.Alignment || (window.rive && window.rive.Alignment);
                
                if (!RiveClass) {
                    throw new Error('Rive library not loaded. Please check the console for errors.');
                }
                
                // First, let's try to detect state machines from the buffer
                // Then initialize Rive with all found state machines
                riveInstance = new RiveClass({
                    buffer: arrayBuffer,
                    canvas: canvas,
                    autoplay: false, // Don't autoplay - wait for user interaction
                    layout: LayoutClass ? new LayoutClass({
                        fit: FitEnum ? FitEnum.Contain : 'contain',
                        alignment: AlignmentEnum ? AlignmentEnum.Center : 'center',
                    }) : undefined,
                    onLoad: () => {
                        setTimeout(() => {
                            try {
                                artboard = riveInstance.artboard;
                                stateMachineInputs = [];
                                
                                let stateMachines = [];
                                
                                if (riveInstance.stateMachines && Array.isArray(riveInstance.stateMachines)) {
                                    stateMachines = riveInstance.stateMachines;
                                }
                                
                                if (artboard) {
                                    if (artboard.stateMachines && Array.isArray(artboard.stateMachines)) {
                                        stateMachines = artboard.stateMachines;
                                    }
                                    
                                    const commonNames = ['State Machine 1', 'StateMachine', 'Main', 'State Machine'];
                                    commonNames.forEach(name => {
                                        try {
                                            if (typeof artboard.stateMachineByName === 'function') {
                                                const sm = artboard.stateMachineByName(name);
                                                if (sm && !stateMachines.includes(sm)) {
                                                    stateMachines.push(sm);
                                                }
                                            }
                                        } catch (e) {}
                                    });
                                }
                                
                                stateMachines.forEach((sm) => {
                                    try {
                                        const inputs = sm.inputs || [];
                                        stateMachineInputs.push(...inputs);
                                    } catch (e) {}
                                });
                                
                                if (riveInstance.inputs && Array.isArray(riveInstance.inputs)) {
                                    stateMachineInputs.push(...riveInstance.inputs);
                                }
                            } catch (error) {}
                            
                            updateControls();
                            setupInteractivity();
                        }, 200);
                    },
                    onLoadError: (error) => {
                        throw new Error('Rive load error: ' + (error.message || 'Unknown error'));
                    }
                });

            } catch (error) {
                updateControls();
            }
        }

        function updateControls() {
            if (!riveInstance) {
                resetBtn.disabled = true;
                return;
            }
            resetBtn.disabled = false;
        }

        resetBtn.addEventListener('click', () => {
            if (riveInstance) {
                riveInstance.reset();
                riveInstance.play();
            }
        });

        // Setup interactivity for Rive animations
        function setupInteractivity() {
            if (!riveInstance) return;

            function handlePointerDown(event) {
                if (!riveInstance) return;
                
                event.preventDefault();
                
                stateMachineInputs.forEach(input => {
                    try {
                        const isTrigger = input.type === 2 || 
                                        input.type === 'trigger' ||
                                        (typeof input.fire === 'function');
                        
                        if (isTrigger) {
                            if (typeof input.fire === 'function') {
                                input.fire();
                            } else if (input.value !== undefined) {
                                const oldValue = input.value;
                                input.value = true;
                                setTimeout(() => {
                                    if (input.value !== undefined) {
                                        input.value = oldValue;
                                    }
                                }, 50);
                            }
                        }
                    } catch (e) {}
                });
            }

            function handlePointerMove(event) {
                if (!riveInstance || stateMachineInputs.length === 0) return;
                
                const rect = canvas.getBoundingClientRect();
                const x = event.clientX - rect.left;
                const y = event.clientY - rect.top;
                
                stateMachineInputs.forEach(input => {
                    try {
                        if (input.type === 0 || input.type === 'boolean') {
                            const name = (input.name || '').toLowerCase();
                            if (name.includes('hover') || name.includes('over')) {
                                if (x >= 0 && x <= canvas.width && y >= 0 && y <= canvas.height) {
                                    if (input.value !== undefined) {
                                        input.value = true;
                                    }
                                }
                            }
                        }
                    } catch (e) {}
                });
            }

            function handlePointerUp(event) {
                event.preventDefault();
            }

            canvas.addEventListener('mousedown', handlePointerDown);
            canvas.addEventListener('mousemove', handlePointerMove);
            canvas.addEventListener('mouseup', handlePointerUp);
            canvas.addEventListener('mouseleave', () => {
                stateMachineInputs.forEach(input => {
                    try {
                        if (input.type === 0 || input.type === 'boolean') {
                            const name = (input.name || '').toLowerCase();
                            if ((name.includes('hover') || name.includes('over')) && input.value !== undefined) {
                                input.value = false;
                            }
                        }
                    } catch (e) {}
                });
            });
            
            canvas.addEventListener('touchstart', (e) => {
                e.preventDefault();
                if (e.touches.length > 0) {
                    const touch = e.touches[0];
                    handlePointerDown({
                        clientX: touch.clientX,
                        clientY: touch.clientY,
                        preventDefault: () => {}
                    });
                }
            }, { passive: false });
            
            canvas.addEventListener('touchmove', (e) => {
                e.preventDefault();
                if (e.touches.length > 0) {
                    const touch = e.touches[0];
                    handlePointerMove({
                        clientX: touch.clientX,
                        clientY: touch.clientY
                    });
                }
            }, { passive: false });
            
            canvas.addEventListener('touchend', (e) => {
                e.preventDefault();
                handlePointerUp(e);
            }, { passive: false });
        }

        // Handle messages from extension
        window.addEventListener('message', event => {
            const message = event.data;
            if (message.command === 'loadFile') {
                loadAnimation(message.dataUri);
            }
        });

        // Request file data on load
        window.vscode.postMessage({ command: 'requestFileData' });
    </script>
</body>
</html>`;
    }

    provideTextDocumentContent(uri: vscode.Uri): string {
        return '';
    }
}
