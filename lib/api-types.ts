/** JSON-safe response shapes shared by the API routes and the client. */

export interface EpochRunResponse {
  ok: true;
  epoch: number;
  pruned: string | null;
  spawned: string | null;
  stateHash: string;
  zeroRevenuePrunes: string[];
  floorPrunes: string[];
}

export interface EpochRunError {
  ok: false;
  error: "unauthorized" | "admin_key_not_configured";
  detail?: string;
}
