import type { MetadataRoute } from "next";

const SITE_URL = "https://www.artivisio.com";

const pages = [
  "", "/services", "/realisations", "/offres-emploi", "/add-offres", "/recruteurs",
  "/blog", "/contact", "/faq", "/mentions", "/politique", "/cookies", "/cgv", "/conditions",
];

const articles = [
  "presence-digitale", "tendances-webdesign-2025", "reseaux-sociaux-impact", "cv-efficace-conseils",
  "personal-branding-clefs", "recherche-emploi-erreurs", "portfolios-inspirants", "optimisation-linkedin",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...pages.map((path) => ({
      url: `${SITE_URL}${path}`,
      changeFrequency: path === "/offres-emploi" ? ("daily" as const) : ("monthly" as const),
      priority: path === "" ? 1 : 0.7,
    })),
    ...articles.map((slug) => ({ url: `${SITE_URL}/blog/${slug}`, changeFrequency: "yearly" as const, priority: 0.5 })),
  ];
}
