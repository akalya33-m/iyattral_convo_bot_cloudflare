import { getAllScrapedPages } from "./scraper.js";

function corsHeaders(origin = "*") {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json"
  };
}

function pickRelevantPages(question, pagesMap) {
  const q = question.toLowerCase();
  const selected = new Set();

  if (/\b(contact|email|mail|phone|call|mobile|number|location|address|map|maps|linkedin|reach)\b/.test(q)) {
    selected.add("contact");
  }
  if (/\b(product|products|item|items|device|hardware|tool|solution|solutions|feature|features|specification|specifications)\b/.test(q)) {
    selected.add("products");
    selected.add("services");
  }
  if (/\b(service|services|course|courses|training|program|programs|syllabus|duration|technology|technologies|workshop|internship)\b/.test(q)) {
    selected.add("services");
    selected.add("products");
  }
  if (/\b(about|history|mission|vision|background|company|who are you|iyattral)\b/.test(q)) {
    selected.add("about");
    selected.add("home");
  }

  // Fallback for greetings or broad questions
  if (selected.size === 0) {
    selected.add("home");
    selected.add("services");
  }

  return Array.from(selected)
    .filter((key) => pagesMap[key])
    .map((key) => `=== ${key.toUpperCase()}.TXT ===\n${pagesMap[key].slice(0, 4500)}`)
    .join("\n\n==============================\n\n");
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "*";
    const headers = corsHeaders(origin);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/") {
      return new Response(
        JSON.stringify({
          status: "Backend running",
          model: env.GROQ_MODEL || "openai/gpt-oss-120b"
        }),
        { status: 200, headers }
      );
    }

    // Optional endpoint to force re-scraping your live website pages immediately
    if (request.method === "GET" && url.pathname === "/scrape") {
      const pages = await getAllScrapedPages(true);
      return new Response(
        JSON.stringify({
          status: "Scraped",
          pagesLoaded: Object.keys(pages)
        }),
        { status: 200, headers }
      );
    }

    if (request.method === "POST" && url.pathname === "/chat") {
      try {
        if (!env.GROQ_API_KEY) {
          return new Response(
            JSON.stringify({
              answer: "Sorry, I cannot answer right now.",
              error: "GROQ_API_KEY secret is missing."
            }),
            { status: 500, headers }
          );
        }

        const body = await request.json().catch(() => ({}));
        const question = (body.question || "").trim();

        if (!question) {
          return new Response(
            JSON.stringify({ error: "Question is required." }),
            { status: 400, headers }
          );
        }

        const pagesMap = await getAllScrapedPages(false);
        const context = pickRelevantPages(question, pagesMap);
        const modelName = env.GROQ_MODEL || "openai/gpt-oss-120b";

        const groqResponse = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${env.GROQ_API_KEY}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            model: modelName,
            temperature: 0.3,
            messages: [
              {
                role: "system",
                content:
                  "You are the official website assistant for Iyattral Technologies. Answer the user's question accurately, concisely, and helpfully based on the scraped website content below. Follow the page routing guidance in each section and include relevant links, emails, phone numbers, or locations when available.\n\n" +
                  context
              },
              {
                role: "user",
                content: question
              }
            ]
          })
        });

        const groqData = await groqResponse.json();

        if (!groqResponse.ok) {
          console.error("GROQ ERROR:", JSON.stringify(groqData));
          return new Response(
            JSON.stringify({
              answer: "Sorry, I cannot answer right now.",
              error: groqData?.error?.message || `Groq HTTP ${groqResponse.status}`
            }),
            { status: 502, headers }
          );
        }

        const answer =
          groqData?.choices?.[0]?.message?.content?.trim() ||
          "Sorry, I cannot answer right now.";

        return new Response(JSON.stringify({ answer }), { status: 200, headers });
      } catch (err) {
        console.error("WORKER ERROR:", err);
        return new Response(
          JSON.stringify({
            answer: "Sorry, I cannot answer right now.",
            error: "Internal server error."
          }),
          { status: 500, headers }
        );
      }
    }

    return new Response(JSON.stringify({ error: "Not found" }), { status: 404, headers });
  }
};