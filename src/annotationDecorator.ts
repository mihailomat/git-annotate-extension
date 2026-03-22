import * as vscode from 'vscode';
import { BlameInfo } from './gitBlame';
import { computeHeatmapColors } from './heatmap';

const ANNOTATION_WIDTH = 18;
const AUTHOR_MAX_LENGTH = 17;

function formatAnnotation(blame: BlameInfo): string {
    const author = blame.author.length > AUTHOR_MAX_LENGTH
        ? blame.author.substring(0, AUTHOR_MAX_LENGTH - 1) + '…'
        : blame.author.padEnd(AUTHOR_MAX_LENGTH);
    const date = new Date(blame.authorTime * 1000).toISOString().split('T')[0];
    return `${date} ${author}`;
}

function buildHoverMessage(blame: BlameInfo): vscode.MarkdownString {
    const date = new Date(blame.authorTime * 1000).toLocaleString();
    const shortHash = blame.commitHash.substring(0, 8);

    const md = new vscode.MarkdownString();
    md.appendMarkdown(`**Commit:** \`${shortHash}\`\n\n`);
    md.appendMarkdown(`**Author:** ${blame.author} ${blame.authorMail}\n\n`);
    md.appendMarkdown(`**Date:** ${date}\n\n`);
    md.appendMarkdown(`---\n\n`);
    md.appendMarkdown(blame.summary);
    return md;
}

export class AnnotationDecorator {
    private decorationTypes: vscode.TextEditorDecorationType[] = [];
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

        const heatmapColors = computeHeatmapColors(blameData);

        const groups = new Map<string, BlameInfo[]>();
        for (const blame of blameData) {
            const color = heatmapColors.get(blame.commitHash)!;
            if (!groups.has(color.hex)) {
                groups.set(color.hex, []);
            }
            groups.get(color.hex)!.push(blame);
        }

        for (const [hex, entries] of groups) {
            const decorationType = vscode.window.createTextEditorDecorationType({
                isWholeLine: true,
                before: {
                    margin: '0 1.5em 0 0',
                    width: `${ANNOTATION_WIDTH}em`,
                    color: new vscode.ThemeColor('editorLineNumber.foreground'),
                    fontStyle: 'bold',
                    backgroundColor: hex,
                    // textDecoration: `none; border-right: 3em solid ${hex}`,
                },
            });

            const decorations: vscode.DecorationOptions[] = entries.map((blame) => ({
                range: new vscode.Range(blame.lineNumber - 1, 0, blame.lineNumber - 1, 0),
                hoverMessage: buildHoverMessage(blame),
                renderOptions: {
                    before: {
                        contentText: formatAnnotation(blame),
                    },
                },
            }));

            editor.setDecorations(decorationType, decorations);
            this.decorationTypes.push(decorationType);
        }

        this.activeFiles.add(editor.document.uri.fsPath);
    }

    clear(editor: vscode.TextEditor): void {
        for (const decorationType of this.decorationTypes) {
            editor.setDecorations(decorationType, []);
            decorationType.dispose();
        }
        this.decorationTypes = [];
        this.activeFiles.delete(editor.document.uri.fsPath);
    }

    dispose(): void {
        for (const decorationType of this.decorationTypes) {
            decorationType.dispose();
        }
        this.decorationTypes = [];
    }
}
