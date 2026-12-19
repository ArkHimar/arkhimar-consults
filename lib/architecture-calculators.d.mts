export const ARCHITECTURE_STATUSES: string[];
export function finiteNumber(value: unknown, fallback?: number): number;
export function round(value: unknown): number;
export function estimateArea(rooms?: Array<{width:number;depth:number}>): number;
export function calculateEstimate(items?: Array<any>, professionalFee?: number, contingency?: number): {base:any;alternative:any};
export function generatePreliminaryRooms(brief?: any): Array<any>;
export function generatePreliminaryLayout(brief?: any): {rooms:Array<any>;scale:number;note:string};
export function generateConceptDirections(brief?: any): Array<any>;
export function analyseSite(input?: any): Array<any>;
