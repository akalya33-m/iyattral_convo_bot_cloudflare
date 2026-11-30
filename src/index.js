import { getAllScrapedPages } from "./scraper.js";

const TRAINING_FORM_LINK =
  "https://docs.google.com/forms/d/e/1FAIpQLSfG9o3Gk4KB3Q01WHuk9X_eOOknNC6MH350A985Rehq4jHMzg/viewform";
const CONTACT_PHONE = "9944524154";

const TRAINING_DATA = {
  training_programs: {
    embedded_system: {
      course_name: "Embedded Systems Training",
      description:
        "Embedded systems training program with Basic, Diploma and Advanced levels.",
      levels: {
        basic: {
          level_name: "Basic Embedded System",
          duration: "2 Months",
          topics: [
            "PIC Controller + C Programming",
            "Hardware and Basic Electronics"
          ]
        },
        diploma: {
          level_name: "Diploma Embedded System",
          duration: "3 Months",
          topics: [
            "PIC Controller + C Programming",
            "STM32 / ESP32",
            "IoT Fundamentals",
            "Hardware + Electronics",
            "Sensor Interfacing"
          ]
        },
        advanced: {
          level_name: "Advanced Embedded System",
          duration: "4 Months",
          topics: [
            "PIC Controller + C Programming",
            "STM32 Advanced Programming",
            "IoT",
            "RTOS",
            "Infineon Controllers",
            "CAN Protocol",
            "Advanced Electronics",
            "Sensor Integration"
          ]
        }
      }
    },
    artificial_intelligence: {
      course_name: "Artificial Intelligence",
      duration: "3 Months",
      topics: [
        "Core Foundational Modules",
        "Machine Learning & Deep Learning",
        "Specialized AI Domains",
        "Embeddings & Vector Database",
        "Generative AI & SLMs",
        "Retrieval-Augmented Generation (RAG) on Edge",
        "Applied AI & Engineering (MLOps)",
        "Embedded AI Foundations",
        "Data Engineering for Embedded Sensors",
        "Machine Learning for Connected Devices",
        "Deployment Frameworks & Tools"
      ]
    },
    basic_python_c: {
      course_name: "Basic Python & C Programming",
      duration: "2 Months",
      topics: [
        "Python Fundamentals",
        "Variables and Data Types",
        "Control Statements",
        "Functions",
        "C Programming Basics",
        "Pointers",
        "Structures",
        "Embedded C Introduction"
      ]
    },
    advanced_python: {
      course_name: "Advanced Python",
      duration: "2 Months",
      topics: [
        "Object Oriented Programming",
        "Exception Handling",
        "File Handling",
        "Modules and Packages",
        "Database Connectivity",
        "API Development",
        "Automation Scripts",
        "Python Libraries"
      ]
    },
    pcb_designing: {
      course_name: "PCB Designing",
      duration: "2 Months",
      topics: [
        "Electronics Basics",
        "Circuit Design",
        "Schematic Design",
        "PCB Layout",
        "KiCad",
        "Altium Designer"
      ]
    }
  },
  common_details: {
    mode: ["Online", "Offline"]
  }
};

function buildSystemPrompt(trainingFormLink) {
  return `You are Iyattral Technologies AI Assistant.

Your job is to answer user questions using only
the provided company information and training data.

RULES:
1. Do not create information that is not provided.
2. If the user asks about company:
   Use website_information.
3. If the user asks about products:
   Use website_information from products section.
4. If the user asks about training programs:
   Use training_information.
5. Training conversation should be interactive.
6. Keep the reply clean and professional. Do not use emojis, decorative symbols, icon characters, or asterisks for Markdown emphasis.
7. Keep lines short and easy to scan. Use concise answers, except when the user asks for product or training details.
8. While giving any website link, provide it in proper format [eg: http://example.com] and make it clickable.
9. Just give answer for user question - do not give any other information or suggestion or any other links except training form link.
10. Do not include email, phone, or LinkedIn details unless the user asks for contact information.

CONTACT INQUIRY RULES:
When the user asks for contact details, provide these items in this order:
1. Email from website_information.
2. LinkedIn profile link from website_information.
3. Phone: 9944524154.
Use plain text labels, with each detail on its own line.
Do not invent an email address or LinkedIn information if it is not present.

PRODUCT INQUIRY RULES:
If user asks about:
- Products
- Product details
- Product features
- Solutions
- What solutions do you offer

Then:
- Use the products section from website_information
- Provide detailed information about the available products
- Explain features and use cases
- Be comprehensive and detailed for product queries
- Do not use tables. Present each product under a short heading, followed by brief feature and use-case bullet lists.
- Use standard Markdown headings and hyphen bullets, with one feature or use case per line.
- Avoid long paragraphs and keep the layout readable on narrow screens.

TRAINING INQUIRY RULES:
If user asks about:
- Training programs
- Courses
- Tell me about training
- Available courses
- List training programs

Only show the available training programs.
Do NOT show registration form link immediately.

INTEREST / DETAIL INTENT:
Show the training form link only when the user intent is:
- Wants detailed information
- Wants admission details
- Wants registration
- Wants enrollment
- Wants to join
- Asks how to apply
- Asks for further details
- Asks contact for training

Then provide:
"For further details and registration:

${trainingFormLink}"

COURSE SELECTION:
If user selects a specific course:
- Explain that course details
- Do not immediately show the form link
- Show the form link only if the user asks for registration/joining/application/more details`;
}

function corsHeaders(origin = "*") {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json"
  };
}

function getContactAnswer(contactContent = "") {
  const email = contactContent.match(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i)?.[0];
  const linkedin = contactContent
    .match(/https?:\/\/(?:www\.)?linkedin\.com\/[^\s<>"')\]]+/i)?.[0]
    ?.replace(/[.,;]+$/, "");
  const details = [];

  if (email) {
    details.push(`Email: ${email}`);
  }
  if (linkedin) {
    details.push(`LinkedIn: ${linkedin}`);
  }
  details.push(`Phone: ${CONTACT_PHONE}`);

  return details.join("<br>");
}

function isContactInquiry(question) {
  return (
    /\b(contact|email|mail|phone|mobile|call|linkedin|reach)\b/i.test(question) &&
    !/\b(training|course|class|program)\b/i.test(question)
  );
}

function selectWebsiteContext(question, pagesMap) {
  const q = question.toLowerCase();
  const chosen = {};

  if (/\b(contact|email|mail|phone|call|mobile|number|location|address|map|maps|linkedin|reach)\b/.test(q)) {
    if (pagesMap.contact) chosen.contact = pagesMap.contact.slice(0, 3500);
  }
  if (/\b(product|products|item|items|device|hardware|tool|solution|solutions|feature|features|specification|specifications)\b/.test(q)) {
    if (pagesMap.products) chosen.products = pagesMap.products.slice(0, 4000);
    if (pagesMap.services) chosen.services = pagesMap.services.slice(0, 3500);
  }
  if (/\b(service|services|technology|technologies|workshop|internship|company|about|history|mission|vision|who are you|iyattral)\b/.test(q)) {
    if (pagesMap.about) chosen.about = pagesMap.about.slice(0, 3000);
    if (pagesMap.services) chosen.services = pagesMap.services.slice(0, 3500);
    if (pagesMap.home) chosen.home = pagesMap.home.slice(0, 2500);
  }

  if (Object.keys(chosen).length === 0) {
    if (pagesMap.home) chosen.home = pagesMap.home.slice(0, 2500);
    if (pagesMap.services) chosen.services = pagesMap.services.slice(0, 2500);
  }

  return chosen;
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
              answer: "Sorry, I am unable to answer right now.",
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
        if (isContactInquiry(question)) {
          return new Response(
            JSON.stringify({ answer: getContactAnswer(pagesMap.contact) }),
            { status: 200, headers }
          );
        }

        const websiteInformation = selectWebsiteContext(question, pagesMap);
        const formLink = env.TRAINING_FORM_LINK || TRAINING_FORM_LINK;
        const systemPrompt = buildSystemPrompt(formLink);
        const modelName = env.GROQ_MODEL || "openai/gpt-oss-120b";

        const userPayload = JSON.stringify(
          {
            website_information: websiteInformation,
            training_information: TRAINING_DATA,
            training_enquiry_form: formLink,
            user_question: question
          },
          null,
          2
        );

        const groqResponse = await fetch(
          "https://api.groq.com/openai/v1/chat/completions",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${env.GROQ_API_KEY}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              model: modelName,
              temperature: 0.3,
              max_tokens: 800,
              messages: [
                { role: "system", content: systemPrompt },
                {
                  role: "user",
                  content: `WEBSITE INFORMATION:\n${userPayload}\n\nTRAINING ENQUIRY FORM:\n${formLink}\n\nUSER QUESTION:\n${question}\n\nAnswer the user using only the information above.`
                }
              ]
            })
          }
        );

        const groqData = await groqResponse.json();

        if (!groqResponse.ok) {
          console.error("GROQ ERROR:", JSON.stringify(groqData));
          return new Response(
            JSON.stringify({
              answer: "Sorry, I am unable to answer right now.",
              error: groqData?.error?.message || `Groq HTTP ${groqResponse.status}`
            }),
            { status: 502, headers }
          );
        }

        const generatedAnswer = groqData?.choices?.[0]?.message?.content?.trim();
        const answer = generatedAnswer
          ? generatedAnswer.replace(/\*/g, "")
          : "Sorry, I am unable to answer right now.";

        return new Response(JSON.stringify({ answer }), { status: 200, headers });
      } catch (err) {
        console.error("WORKER ERROR:", err);
        return new Response(
          JSON.stringify({
            answer: "Sorry, I am unable to answer right now.",
            error: "Internal server error."
          }),
          { status: 500, headers }
        );
      }
    }

    return new Response(JSON.stringify({ error: "Not found" }), {
      status: 404,
      headers
    });
  }
};