import type { MetadataRoute } from "next";
import { AGENT_BY_ID } from "@/lib/fleet";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://darwindesk.eth.limo";
  const routes = ["", "/floor", "/agents", "/evolution", "/protocol"];
  return [
    ...routes.map((route) => ({
      url: `${base}${route}`,
      lastModified: new Date(),
      changeFrequency: "hourly" as const,
      priority: route === "" ? 1 : route === "/floor" ? 0.9 : 0.7,
    })),
    ...[...AGENT_BY_ID.keys()].map((agentId) => ({
      url: `${base}/agents/${agentId}`,
      lastModified: new Date(),
      changeFrequency: "hourly" as const,
      priority: 0.6,
    })),
  ];
}
