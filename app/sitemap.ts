import type { MetadataRoute } from "next";

const AGENTS = ["guard-01", "maker-02", "scout-03", "guard-04", "scout-04"];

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
    ...AGENTS.map((agentId) => ({
      url: `${base}/agents/${agentId}`,
      lastModified: new Date(),
      changeFrequency: "hourly" as const,
      priority: 0.6,
    })),
  ];
}
