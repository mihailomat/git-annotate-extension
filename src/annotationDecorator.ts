import * as vscode from 'vscode';
import { BlameInfo } from './gitBlame';

const ANNOTATION_WIDTH = 22; // characters
const AUTHOR_MAX_LENGTH = 17;

function formatAnnotation(blame: BlameInfo): string {
    const author = blame.author.length > AUTHOR_MAX_LENGTH
        ? blame.author.substring(0, AUTHOR_MAX_LENGTH - 1) + '…'
        : blame.author.padEnd(AUTHOR_MAX_LENGTH);
    const date = new Date(blame.authorTime * 1000).toISOString().split('T')[0];
    return `${date} ${author}`;
}

export class AnnotationDecorator {
    private decorationType: vscode.TextEditorDecorationType | undefined;
    private activeFiles = new Set<string>();

    toggle(editor: vscode.TextEditor, blameData: BlameInfo[]): void {
        const filePath = editor.document.uri.fsPath;

        if (this.activeFiles.has(filePath)) {
            this.clear(editor);
        } else {
            this.apply(editor, blameData);
        }
    }

    isActive(filePath: string): boolean {
        return this.activeFiles.has(filePath);
    }

    private apply(editor: vscode.TextEditor, blameData: BlameInfo[]): void {
        this.clear(editor);

        this.decorationType = vscode.window.createTextEditorDecorationType({
            isWholeLine: true,
            before: {
                margin: '0 1.5em 0 0',
                width: `${ANNOTATION_WIDTH}em`,
                color: new vscode.ThemeColor('editorLineNumber.foreground'),
                fontStyle: 'italic',
            },
        });

        const decorations: vscode.DecorationOptions[] = blameData.map((blame) => ({
            range: new vscode.Range(blame.lineNumber - 1, 0, blame.lineNumber - 1, 0),
            renderOptions: {
                before: {
                    contentText: formatAnnotation(blame),
                },
            },
        }));

        editor.setDecorations(this.decorationType, decorations);
        this.activeFiles.add(editor.document.uri.fsPath);
    }

    clear(editor: vscode.TextEditor): void {
        if (this.decorationType) {
            editor.setDecorations(this.decorationType, []);
            this.decorationType.dispose();
            this.decorationType = undefined;
        }
        this.activeFiles.delete(editor.document.uri.fsPath);
    }

    dispose(): void {
        this.decorationType?.dispose();
    }
}
