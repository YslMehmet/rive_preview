import * as vscode from 'vscode';
import * as path from 'path';
import { RivePreviewProvider } from './rivePreview';

export function activate(context: vscode.ExtensionContext) {
    const provider = new RivePreviewProvider();

    context.subscriptions.push(
        vscode.commands.registerCommand('rivePreview.openPreview', async (uri?: vscode.Uri) => {
            try {
                let resource = uri;

                // If no URI provided, try to get from active editor or show file picker
                if (!resource) {
                    if (vscode.window.activeTextEditor) {
                        resource = vscode.window.activeTextEditor.document.uri;
                    } else {
                        // Show file picker to select a .riv file
                        const fileUri = await vscode.window.showOpenDialog({
                            canSelectMany: false,
                            openLabel: 'Open Rive Animation',
                            filters: {
                                'Rive Files': ['riv']
                            }
                        });

                        if (fileUri && fileUri[0]) {
                            resource = fileUri[0];
                        } else {
                            return;
                        }
                    }
                }

                // Verify it's a .riv file
                if (resource) {
                    const fsPath = resource.fsPath || resource.path;

                    if (fsPath.endsWith('.riv') || fsPath.toLowerCase().endsWith('.riv')) {
                        await RivePreviewProvider.createOrShow(context.extensionUri, resource);
                    } else {
                        vscode.window.showWarningMessage(`Selected file is not a .riv file.`);
                    }
                }
            } catch (error) {
                // Silently fail
            }
        })
    );

    context.subscriptions.push(
        vscode.workspace.onDidChangeTextDocument((e: vscode.TextDocumentChangeEvent) => {
            if (e.document.uri.scheme === 'file' && e.document.uri.fsPath.endsWith('.riv')) {
                RivePreviewProvider.update(e.document.uri);
            }
        })
    );

    context.subscriptions.push(
        vscode.workspace.registerTextDocumentContentProvider(
            'rive-preview',
            provider
        )
    );
}

export function deactivate() { }
