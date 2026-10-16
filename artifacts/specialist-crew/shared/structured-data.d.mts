export const SITE_URL: string;
export const SCHEMA_ID: string;
export const spanishAgencyPath: string;
export function getStructuredData(path: string): Record<string, unknown> | null;
export function getLanguageAlternates(path: string): string[][];
export function serializeStructuredData(data: Record<string, unknown>): string;
