/** JSON-safe response shapes shared by the API routes and the client. */

export interface EpochRunResponse {
  ok?: true;
  epoch: number;
  /** Desk-server returns string[]; the local engine string | null. */
  pruned: string[] | string | null;
  spawned: string | null;
  stateHash: string;
  zeroRevenuePrunes?: string[];
  floorPrunes?: string[];
  dryRun?: boolean;
  plannedPrunes?: string[];
  plannedSpawn?: unknown;
  failures?: Array<{ agentId: string; step: string; error: string }>;
}

export interface EpochRunError {
  ok: false;
  error: "unauthorized" | "admin_key_not_configured";
  detail?: string;
}
