import * as vscode from 'vscode';
import { getBlameForFile, getBlameForBuffer } from './gitBlame';
import { AnnotationDecorator } from './annotationDecorator';

const decorator = new AnnotationDecorator();
let debounceTimer: NodeJS.Timeout | undefined;

async function fetchAndApplyBlame(editor: vscode.TextEditor): Promise<void> {
	const filePath = editor.document.uri.fsPath;
	const workspaceFolder = vscode.workspace.getWorkspaceFolder(editor.document.uri);
	if (!workspaceFolder) {
		vscode.window.showWarningMessage('File is not in a workspace folder');
		return;
	}

	const blameData = await getBlameForFile(filePath, workspaceFolder.uri.fsPath);
	decorator.applyBlame(editor, blameData);
}

async function refreshBlameFromBuffer(editor: vscode.TextEditor): Promise<void> {
	const filePath = editor.document.uri.fsPath;
	const workspaceFolder = vscode.workspace.getWorkspaceFolder(editor.document.uri);
	if (!workspaceFolder) {
		return;
	}

	const bufferContent = editor.document.getText();
	const blameData = await getBlameForBuffer(filePath, workspaceFolder.uri.fsPath, bufferContent);
	decorator.applyBlame(editor, blameData);
}

export function activate(context: vscode.ExtensionContext) {
	const toggleCommand = vscode.commands.registerCommand('git-annotate.toggleBlame', async () => {
		const editor = vscode.window.activeTextEditor;
		if (!editor) {
			return;
		}

		if (editor.document.uri.scheme !== 'file') {
			vscode.window.showWarningMessage('Git Annotate: Only available for files on disk');
			return;
		}

		if (decorator.isActive(editor.document.uri.fsPath)) {
			decorator.clear(editor);
			return;
		}

		try {
			await fetchAndApplyBlame(editor);
		} catch (err: unknown) {
			const message = err instanceof Error ? err.message : String(err);
			vscode.window.showErrorMessage(`Git blame failed: ${message}`);
		}
	});

	const onChange = vscode.workspace.onDidChangeTextDocument((event) => {
		const editor = vscode.window.activeTextEditor;
		if (!editor || editor.document !== event.document) {
			return;
		}
		if (!decorator.isActive(event.document.uri.fsPath)) {
			return;
		}

		clearTimeout(debounceTimer);
		debounceTimer = setTimeout(async () => {
			try {
				await refreshBlameFromBuffer(editor);
			} catch {
				// Silently ignore
			}
		}, 300);
	});

	const onEditorChange = vscode.window.onDidChangeActiveTextEditor(async (editor) => {
		if (!editor) {
			return;
		}
		if (!decorator.isActive(editor.document.uri.fsPath)) {
			return;
		}

		try {
			await refreshBlameFromBuffer(editor);
		} catch {
			decorator.clear(editor);
		}
	});

	context.subscriptions.push(toggleCommand, onChange, onEditorChange, decorator);
}

export function deactivate() {}
