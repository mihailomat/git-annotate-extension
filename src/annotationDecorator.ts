import * as vscode from 'vscode';
import { BlameInfo } from './gitBlame';
import { computeHeatmapColors } from './heatmap';

const ANNOTATION_WIDTH = 18;
const UNCOMMITTED_HASH = '0000000000000000000000000000000000000000';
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

    isActive(filePath: string): boolean {
        return this.activeFiles.has(filePath);
    }

    applyBlame(editor: vscode.TextEditor, blameData: BlameInfo[]): void {
        this.clearDecorations(editor);

        const heatmapColors = computeHeatmapColors(blameData);

        // Separate committed lines from uncommitted (placeholder) lines
        const committedEntries: BlameInfo[] = [];
        const placeholderLines: number[] = [];

        for (const blame of blameData) {
            if (blame.commitHash === UNCOMMITTED_HASH) {
                placeholderLines.push(blame.lineNumber - 1);
            } else {
                committedEntries.push(blame);
            }
        }

        // Group committed entries by heatmap color
        const groups = new Map<string, BlameInfo[]>();
        for (const blame of committedEntries) {
            const color = heatmapColors.get(blame.commitHash)!;
            if (!groups.has(color.hex)) {
                groups.set(color.hex, []);
            }
            groups.get(color.hex)!.push(blame);
        }

        // Add empty placeholders for uncommitted lines
        if (placeholderLines.length > 0) {
            const placeholderType = vscode.window.createTextEditorDecorationType({
                isWholeLine: true,
                before: {
                    margin: '0 1.5em 0 0',
                    width: `${ANNOTATION_WIDTH}em`,
                    contentText: '',
                },
            });

            const placeholders: vscode.DecorationOptions[] = placeholderLines.map((line) => ({
                range: new vscode.Range(line, 0, line, 0),
            }));

            editor.setDecorations(placeholderType, placeholders);
            this.decorationTypes.push(placeholderType);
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

    private clearDecorations(editor: vscode.TextEditor): void {
        for (const decorationType of this.decorationTypes) {
            editor.setDecorations(decorationType, []);
            decorationType.dispose();
        }
        this.decorationTypes = [];
    }

    clear(editor: vscode.TextEditor): void {
        this.clearDecorations(editor);
        this.activeFiles.delete(editor.document.uri.fsPath);
    }

    dispose(): void {
        for (const decorationType of this.decorationTypes) {
            decorationType.dispose();
        }
        this.decorationTypes = [];
    }
}
