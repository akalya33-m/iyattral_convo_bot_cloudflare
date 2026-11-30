export const STATIC_CONTENT = {
  home: `PAGE TYPE: HOME PAGE

This page contains company introduction
and general overview.

Use this page for:
- Company introduction
- Who are you?
- General information

For detailed services use services page.`,

  about: `PAGE TYPE: ABOUT PAGE

This page contains company background,
history, mission and vision.

Use this page for:
- About company
- Company history
- Mission
- Vision

For service details use services page.`,

  services: `PAGE TYPE: SERVICES PAGE

This is the main source for all services
and technical solutions.

Use this page for:
- Services
- Solutions
- Products
- Technologies

This page contains complete service details.`,

  contact: `PAGE TYPE: CONTACT PAGE

This page contains official contact information.
Official phone number: 9944524154.

Use this page for:
- Email
- Phone
- Location
- LinkedIn`,

  products: `PAGE TYPE: PRODUCTS PAGE

This page contains information about all products and solutions.

Use this page for:
- Products
- Product details
- Product features
- Solutions
- Technologies offered

This page contains complete product information.`
};

export const PAGES = {
  home: "https://iyattraltechnologies.com/",
  about: "https://iyattraltechnologies.com/about/",
  services: "https://iyattraltechnologies.com/services/",
  products: "https://iyattraltechnologies.com/product/",
  contact: "https://iyattraltechnologies.com/contact/"
};

function decodeEntities(str) {
  return str
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#039;|&apos;/gi, "'")
    .replace(/&ndash;|&mdash;/gi, "-")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function extractHiddenLinks(html) {
  const extracted = [];
  const seen = new Set();
  const hrefRegex = /<a\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>/gi;

  let match;
  while ((match = hrefRegex.exec(html)) !== null) {
    const href = decodeEntities(match[1].trim());
    if (!href || seen.has(href)) continue;

    if (href.includes("linkedin.com")) {
      seen.add(href);
      extracted.push(`\nLinkedIn:\n${href}`);
    } else if (href.includes("maps.app.goo.gl") || href.includes("google.com/maps")) {
      seen.add(href);
      extracted.push(`\nLocation:\n${href}`);
    } else if (href.toLowerCase().startsWith("mailto:")) {
      const email = href.slice(7).trim();
      if (email && !seen.has(email)) {
        seen.add(email);
        extracted.push(`\nEmail:\n${email}`);
      }
    } else if (href.toLowerCase().startsWith("tel:")) {
      const phone = href.slice(4).trim();
      if (phone && !seen.has(phone)) {
        seen.add(phone);
        extracted.push(`\nPhone:\n${phone}`);
      }
    }
  }

  return extracted;
}

function parsePageHtml(html) {
  const hiddenLinks = extractHiddenLinks(html);

  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, "\n")
    .replace(/<style[\s\S]*?<\/style>/gi, "\n")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, "\n")
    .replace(/<[^>]+>/g, "\n");

  const lines = decodeEntities(stripped)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  return [...lines, ...hiddenLinks].join("\n");
}

export async function scrapeSinglePage(name, url) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0"
      },
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const html = await response.text();
    const scrapedContent = parsePageHtml(html);

    return `${STATIC_CONTENT[name]}\n\nLATEST WEBSITE CONTENT:\n${scrapedContent}`;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function getAllScrapedPages(forceRefresh = false) {
  const cache = caches.default;
  const cacheKey = new Request("https://iyattral-chatbot.internal/scraped-pages-v1");

  if (!forceRefresh) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      return await cached.json();
    }
  }

  const results = {};

  await Promise.all(
    Object.entries(PAGES).map(async ([name, url]) => {
      try {
        results[name] = await scrapeSinglePage(name, url);
      } catch (err) {
        console.error(`${name} failed:`, err);
        results[name] = `${STATIC_CONTENT[name]}\n\nLATEST WEBSITE CONTENT:\n(Scrape failed: ${err.message})`;
      }
    })
  );

  const cacheableResponse = new Response(JSON.stringify(results), {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=3600"
    }
  });
  await cache.put(cacheKey, cacheableResponse);

  return results;
}