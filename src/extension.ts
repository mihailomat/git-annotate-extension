import * as vscode from 'vscode';
import { getBlameForFile } from './gitBlame';

const activeEditors = new Set<string>();
const outputChannel = vscode.window.createOutputChannel('Git Blame');

export function activate(context: vscode.ExtensionContext) {
	const toggleCommand = vscode.commands.registerCommand('git-annotate.toggleBlame', async () => {
		const editor = vscode.window.activeTextEditor;
		if (!editor) {
			return;
		}

		const filePath = editor.document.uri.fsPath;
		
		const isToggleOn = activeEditors.has(filePath);
		if (isToggleOn) {
			activeEditors.delete(filePath);
			vscode.window.showInformationMessage('Git Blame: OFF');
			return;
		}

		const workspaceFolder = vscode.workspace.getWorkspaceFolder(editor.document.uri);
		if (!workspaceFolder) {
			vscode.window.showWarningMessage('File is not in a workspace folder');
			return;
		}

		try {
			const blameData = await getBlameForFile(filePath, workspaceFolder.uri.fsPath);
			activeEditors.add(filePath);

			// Temporary: log blame data to verify parsing
			outputChannel.clear();
			for (const blame of blameData.slice(0, 10)) {
				outputChannel.appendLine(
					`L${blame.lineNumber}: ${blame.author} | ${new Date(blame.authorTime * 1000).toISOString().split('T')[0]} | ${blame.summary}`
				);
			}
			outputChannel.appendLine(`... ${blameData.length} lines total`);
			outputChannel.show(true);

			vscode.window.showInformationMessage('Git Blame: ON');
		} catch (err: unknown) {
			const message = err instanceof Error ? err.message : String(err);
			vscode.window.showErrorMessage(`Git blame failed: ${message}`);
		}
	});

	context.subscriptions.push(toggleCommand);
}

export function deactivate() {}
