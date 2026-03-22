import * as vscode from 'vscode';

const activeEditors = new Set<string>();

export function activate(context: vscode.ExtensionContext) {
	const toggleCommand = vscode.commands.registerCommand('git-annotate.toggleBlame', () => {
		const editor = vscode.window.activeTextEditor;
		if (!editor) {
			return;
		}

		const filePath = editor.document.uri.fsPath;

		if (activeEditors.has(filePath)) {
			activeEditors.delete(filePath);
			vscode.window.showInformationMessage('Git Blame: OFF');
		} else {
			activeEditors.add(filePath);
			vscode.window.showInformationMessage('Git Blame: ON');
		}
	});

	context.subscriptions.push(toggleCommand);
}

export function deactivate() {}
