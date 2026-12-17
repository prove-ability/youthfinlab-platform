const site = "https://proveailab.dev";
export function searchFile(path: string, paths: string[], live: boolean, head: boolean) {
  const xml = path === "/sitemap.xml";
  if (xml && !live) return new Response(null,{status:404});
  const body = xml
    ? '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      paths.map(route => `  <url><loc>${site}${route}</loc></url>`).join("\n") + "\n</urlset>"
    : live ? `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${site}/sitemap.xml\n`
           : "User-agent: *\nDisallow: /\n";
  return new Response(head ? null : body,{headers:{
    "Content-Type": (xml ? "application/xml" : "text/plain") + "; charset=utf-8",
    "Cache-Control": "public, max-age=300"
  }});
}

export function structuredData(path:string, page:{title:string;description:string}) {
  const provider = {"@type":"Organization", name:"PROVE", url:site+"/", logo:site+"/assets/prove.svg"};
  const kind = path.startsWith("/courses/") ? "Course" : path === "/" ? "WebSite" : "CollectionPage";
  return JSON.stringify({
    "@context":"https://schema.org", "@type":kind, url:site+path,
    name: path === "/" ? "PROVE 프로브" : page.title,
    description:page.description, inLanguage:"ko-KR",
    ...(kind==="Course" ? {provider} : {publisher:provider}),
  }).replaceAll("<","\\u003c");
}
