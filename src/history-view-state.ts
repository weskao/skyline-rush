import { reactive } from 'vue';

export const historySections = ['races', 'daily', 'medals', 'cloud'] as const;
export type HistorySection = typeof historySections[number];

interface HistoryRun {
  fields: string[];
  best: boolean;
  bestLabel: string;
  detail: string;
}
interface TrendPoint { x: number; y: number; title: string }
interface HistoryModeRow {
  mode: string;
  personalBest: boolean;
  ghost: boolean;
  text: string;
}
interface DailyBoardEntry { time: string; finish: string; style: string }
interface HistoryView {
  section: HistorySection;
  challengeMedals: Array<{ id: string; name: string; detail: string; awarded: boolean; status: string }>;
  challengeMedalCount: string;
  challengeMedalPeaks: string;
  modeHistoryEmpty: boolean;
  modeRuns: HistoryModeRow[];
  dailyStatus: string;
  dailyCourse: { track: string; name: string; modifier: string } | null;
  dailyStartDisabled: boolean;
  dailyBoard: DailyBoardEntry[];
  medalAwards: Record<string, string | null>;
  medalNotAwarded: string;
  achievementStatus: string;
  awardedMedalCount: number;
  careerSummary: string;
  historyEmpty: boolean;
  previewTrack: string | null;
  trendVisible: boolean;
  trendLabel: string;
  trendPolyPoints: string;
  trendCircles: TrendPoint[];
  historyRuns: HistoryRun[];
}
export const historyView = reactive<HistoryView>({
  section: 'races',
  challengeMedals: [], challengeMedalCount: '', challengeMedalPeaks: '',
  modeHistoryEmpty: true, modeRuns: [],
  dailyStatus: 'No daily challenge is available yet.', dailyCourse: null, dailyStartDisabled: true, dailyBoard: [],
  awardedMedalCount: 0, medalAwards: {}, medalNotAwarded: 'Not awarded', achievementStatus: 'Your awarded medals will appear here when available.',
  careerSummary: '', historyEmpty: true, previewTrack: null, trendVisible: false,
  trendLabel: '', trendPolyPoints: '', trendCircles: [], historyRuns: [],
});
export function updateHistoryView(changes: Partial<HistoryView>): void {
  Object.assign(historyView, changes);
}
