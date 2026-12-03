import { site } from "@/content/profile";
import type { Locale } from "@/i18n/routing";

/**
 * schema.org CreativeWork + breadcrumb for a project page. Only what the page itself says:
 * name, lead, author. No ratings, dates or metrics (none are sourced).
 */
export function ProjectJsonLd({ locale, slug, name, description }: { locale: Locale; slug: string; name: string; description: string }) {
  const url = `${site.url}/${locale}/projects/${slug}`;
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CreativeWork",
        name,
        description,
        url,
        inLanguage: locale === "pt" ? "pt-BR" : "en",
        author: { "@type": "Person", "@id": `${site.url}/#person`, name: site.name, url: `${site.url}/${locale}` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: site.name, item: `${site.url}/${locale}` },
          { "@type": "ListItem", position: 2, name, item: url },
        ],
      },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
