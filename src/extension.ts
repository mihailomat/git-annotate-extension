import * as vscode from 'vscode';
import { getBlameForFile } from './gitBlame';
import { AnnotationDecorator } from './annotationDecorator';

const decorator = new AnnotationDecorator();

export function activate(context: vscode.ExtensionContext) {
	const toggleCommand = vscode.commands.registerCommand('git-annotate.toggleBlame', async () => {
		const editor = vscode.window.activeTextEditor;
		if (!editor) {
			return;
		}

		const filePath = editor.document.uri.fsPath;

		if (decorator.isActive(filePath)) {
			decorator.clear(editor);
			return;
		}

		const workspaceFolder = vscode.workspace.getWorkspaceFolder(editor.document.uri);
		if (!workspaceFolder) {
			vscode.window.showWarningMessage('File is not in a workspace folder');
			return;
		}

		try {
			const blameData = await getBlameForFile(filePath, workspaceFolder.uri.fsPath);
			decorator.toggle(editor, blameData);
		} catch (err: unknown) {
			const message = err instanceof Error ? err.message : String(err);
			vscode.window.showErrorMessage(`Git blame failed: ${message}`);
		}
	});

	context.subscriptions.push(toggleCommand, decorator);
}

export function deactivate() {}
