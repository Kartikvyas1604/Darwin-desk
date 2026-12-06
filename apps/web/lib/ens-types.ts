/** Result of resolving an agent's ENSv2 name on Sepolia (registry -> resolver -> text records). */
export type EnsLookup =
  | { status: "resolved"; resolver: string; subregistry: string; records: { key: string; value: string }[] }
  | { status: "not-registered" }
  | { status: "error"; message: string };
