export const CINEMATIC_ASPECT_RATIOS: string[];
export const CINEMATIC_RESOLUTIONS: Array<'1K'|'2K'|'4K'>;
export const CINEMATIC_ENVIRONMENT_TYPES: Array<'random-reference'|'actual-site-photo'>;
export function cleanCinematicText(value: unknown,maxLength?: number): string;
export function validCinematicOption<T extends string>(value: unknown,allowed: readonly T[],fallback: T): T;
export function materialAnalysisPrompt(prompt: string): string;
export function environmentAnalysisPrompt(prompt: string,environmentType: string): string;
export function cinematicImagePrompt(session: {
  prompt: string;
  mode: 'quick'|'guided';
  materialAnalysis?: string;
  environmentAnalysis?: string;
  environmentType?: string;
  baseAssetId?: string;
  geometryLock?: boolean;
}): string;
export function nextCinematicStage<T extends string>(session: {stage: string}|null|undefined,expected: string,next: T): T;
