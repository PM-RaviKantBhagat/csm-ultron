export type Ats = "greenhouse" | "lever" | "ashby" | "workable" | "smartrecruiters" | "recruitee";

export const ATS_LIST: Ats[] = ["greenhouse", "lever", "ashby", "workable", "smartrecruiters", "recruitee"];

export interface Board {
  ats: Ats;
  board: string;
}

export interface Company {
  company: string;
  domain: string;
  category: "ai_startup" | "startup" | "tech";
  hq: string;
  candidates: Board[];
}

/** A company with the board confirmed by verify_sources (or the first candidate if never verified). */
export interface Source extends Company {
  ats: Ats;
  board: string;
  verified: boolean;
  lastCheckedAt?: string;
  lastError?: string;
  openJobs?: number;
}

export type Seniority = "ic" | "senior" | "lead" | "manager" | "head" | "director" | "vp";
export type Region = "IN" | "UK" | "US" | "EU" | "REMOTE" | "OTHER";

export interface Job {
  /** Stable id: ats:board:jobId */
  id: string;
  company: string;
  ats: Ats;
  board: string;
  title: string;
  location: string;
  regions: Region[];
  remote: boolean;
  department?: string;
  postedAt?: string;
  updatedAt?: string;
  url: string;
  salary?: string;
  description?: string;
  /** Filled by the CS classifier */
  isCustomerSuccess: boolean;
  seniority?: Seniority;
  csScore: number;
}

export interface FetchResult {
  company: string;
  ats: Ats;
  board: string;
  ok: boolean;
  jobs: Job[];
  error?: string;
}
