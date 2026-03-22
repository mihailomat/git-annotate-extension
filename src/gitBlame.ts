import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export interface BlameInfo {
    commitHash: string;
    author: string;
    authorMail: string;
    authorTime: number;
    summary: string;
    lineNumber: number;
}

export async function getBlameForFile(filePath: string, repoRoot: string): Promise<BlameInfo[]> {
    const { stdout: rawBlameOutput } = await execFileAsync('git', ['blame', '--porcelain', '--', filePath], { cwd: repoRoot });
    return parsePorcelainOutput(rawBlameOutput);
}

function parsePorcelainOutput(output: string): BlameInfo[] {
    const lines = output.split('\n');
    const result: BlameInfo[] = [];
    const commitMetadataCache = new Map<string, Partial<BlameInfo>>();

    let currentHash = '';
    let currentLineNumber = 0;
    let current: Partial<BlameInfo> = {};

    for (const line of lines) {
        const isContentLine = line.startsWith('\t');
        if (isContentLine) {
            result.push({
                commitHash: currentHash,
                author: current.author ?? 'Unknown',
                authorMail: current.authorMail ?? '',
                authorTime: current.authorTime ?? 0,
                summary: current.summary ?? '',
                lineNumber: currentLineNumber,
            });
            continue;
        }

        // header line format: <40 characters hash> <original-line> <final-line> [<num-lines>]
        const headerLineRegex = /^([0-9a-f]{40}) \d+ (\d+)/;
        const headerMatch = line.match(headerLineRegex);
        if (headerMatch) {
            currentHash = headerMatch[1];
            currentLineNumber = parseInt(headerMatch[2], 10);

            if (commitMetadataCache.has(currentHash)) {
                current = commitMetadataCache.get(currentHash)!;
            } else {
                current = {};
                commitMetadataCache.set(currentHash, current);
            }
            continue;
        }

        // const metadataField = line.split('')[0];
        // current[metadataField]  = line.substring(`${metadataField} `.length);
        if (line.startsWith('author ')) {
            current.author = line.substring('author '.length);
        } else if (line.startsWith('author-mail ')) {
            current.authorMail = line.substring('author-mail '.length);
        } else if (line.startsWith('author-time ')) {
            current.authorTime = parseInt(line.substring('author-time '.length), 10);
        } else if (line.startsWith('summary ')) {
            current.summary = line.substring('summary '.length);
        }
    }

    return result;
}
