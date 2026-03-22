import { BlameInfo } from './gitBlame';

interface BlameScale {
    maxDays: number;
    hex: string;
    border: string;
    label: string;
}

const BLAME_SCALE: BlameScale[] = [
    { maxDays: Infinity, hex: '#fdf5e8', border: '#e8d5a8', label: '2+ years' },
    { maxDays: 365,      hex: '#f8e8c4', border: '#d4b870', label: '1–2 years' },
    { maxDays: 273,      hex: '#f2d28a', border: '#c4963c', label: '9–12 mo' },
    { maxDays: 182,      hex: '#e8b85c', border: '#b47820', label: '6–9 mo' },
    { maxDays: 90,       hex: '#d4943a', border: '#9c6418', label: '3–6 mo' },
    { maxDays: 30,       hex: '#b86e20', border: '#804a10', label: '1–3 mo' },
    { maxDays: 14,       hex: '#9a5018', border: '#6a3210', label: '2–4 wk' },
    { maxDays: 7,        hex: '#7c3810', border: '#521e08', label: '1–2 wk' },
    { maxDays: 1,        hex: '#5e2408', border: '#3a1204', label: '2–7 days' },
    { maxDays: 0,        hex: '#3e1204', border: '#1e0800', label: 'Today' },
];

export interface HeatmapColor {
    hex: string;
    border: string;
    label: string;
}



function getColorForTimestamp(authorTime: number): HeatmapColor {
    const SECONDS_IN_DAYS = 60 * 60 * 24;
    const now = Date.now() / 1000;
    const ageDays = (now - authorTime) / SECONDS_IN_DAYS;

    for (let i = BLAME_SCALE.length - 1; i >= 0; i--) {
        if (ageDays <= BLAME_SCALE[i].maxDays) {
            return BLAME_SCALE[i];
        }
    }

    return BLAME_SCALE[0];
}

export function computeHeatmapColors(blameData: BlameInfo[]): Map<string, HeatmapColor> {
    const colorByCommit = new Map<string, HeatmapColor>();

    for (const blame of blameData) {
        if (!colorByCommit.has(blame.commitHash)) {
            colorByCommit.set(blame.commitHash, getColorForTimestamp(blame.authorTime));
        }
    }

    return colorByCommit;
}
