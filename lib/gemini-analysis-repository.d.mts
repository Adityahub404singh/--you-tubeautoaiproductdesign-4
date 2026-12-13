export interface AnalysisRecord {
  id: string;
  videoId: string;
  userId: string;
  status: string;
  model: string;
  technicalReport: string | null;
  semanticReport: string | null;
  errorCode: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface AnalysisRepository {
  find(videoId: string, userId: string): Promise<AnalysisRecord | null>;
  upsert(input: { videoId: string; userId: string; model: string }): Promise<AnalysisRecord | null>;
  update(id: string, userId: string, values: Partial<Pick<AnalysisRecord, "status" | "model" | "technicalReport" | "semanticReport" | "errorCode">>): Promise<AnalysisRecord | null>;
  claim(id: string, userId: string): Promise<boolean>;
  close(): Promise<void>;
}
export function createAnalysisRepository(client?: unknown): AnalysisRepository;
