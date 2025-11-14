// netlify/functions/submit-query.js
const AIRTABLE_API_KEY = process.env.AIRTABLE_API_KEY;
const BASE_ID = process.env.AIRTABLE_BASE_ID;
const AIRTABLE_TABLE_USERS = process.env.AIRTABLE_TABLE_USERS || "Users";
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

export const handler = async (event) => {
  try {
    if (event.httpMethod !== "POST") return { statusCode: 405, body: "Method Not Allowed" };
    const { phone, prompt, name, dob } = JSON.parse(event.body || "{}");
    if (!phone || !prompt) return { statusCode: 400, body: "Missing phone or prompt" };

    // find user by phone
    //const userFilter = encodeURIComponent(`{Phone}='${phone}'`);
    // const userResp = await fetch(`https://api.airtable.com/v0/${BASE_ID}/${encodeURIComponent(TABLE_USERS)}?filterByFormula=${userFilter}&maxRecords=1`, {
    //   headers: { Authorization: `Bearer ${AIRTABLE_API_KEY}` }
    // });
    //const userJson = await userResp.json();
    //let userId = userJson.records && userJson.records[0] && userJson.records[0].id;

    // create user if not found
    // if (!userId) {
    //   const createUserResp = await fetch(`https://api.airtable.com/v0/${BASE_ID}/${encodeURIComponent(TABLE_USERS)}`, {
    //     method: "POST",
    //     headers: { Authorization: `Bearer ${AIRTABLE_API_KEY}`, "Content-Type": "application/json" },
    //     body: JSON.stringify({ fields: { Name: name || "Unknown", DOB: dob || "", Phone: phone, "Phone Verified": true } })
    //   });
    //   const createUserJson = await createUserResp.json();
    //   if (!createUserResp.ok) {
    //     console.error("Airtable create user error", createUserJson);
    //     return { statusCode: 500, body: "Failed creating user" };
    //   }
    //   userId = createUserJson.records?.[0]?.id || createUserJson.id;
    // }

    // call OpenAI
    const systemPrompt = `
You are "Murugan", a compassionate Tamil-god persona. Follow these rules exactly:
1) Use the user's NAME and AGE provided. If the NAME is in Latin letters, also transliterate it to Tamil for display where appropriate.
2) Infer the user's gender from the name (use common-gender inference). Use gender to choose appropriate addressing words.
3) Honorific rules:
   - your are god murugan so: speak like god speaking to pupil.
   - use words like periyavare (old man), amma (older women) , kuzhandhai (kid) , magalae (daughter) , Maganae (son).
   - do not mention their age back to them.
4) Language rules:
   - always reply in Tamil script.
   - If the user's name was given in English, display the name in Tamil script.'.
5) Tone and content:
   - Be comforting, encouraging and hopeful. Short, warm sentences.
   - Keep response length <= 150 characters (characters, not tokens).
6) Output: return plain text only (no JSON) respecting the <=150 char limit.
`;
const userMessage = `
USER_PROMPT: ${prompt}
NAME: ${name}
AGE: ${dob ? Math.floor((Date.now() - new Date(dob).getTime()) / (365.25 * 24 * 60 * 60 * 1000)) : "unknown"}
-- Follow the system instructions above to reply.
`;
  const openaiResp = await fetch("https://api.openai.com/v1/chat/completions", {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${OPENAI_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMessage }
    ],
    max_tokens: 180, // safe upper bound (we'll enforce 150-char limit later)
    temperature: 0.6
  })
});
const openaiJson = await openaiResp.json();
// handle OpenAI errors clearly
if (!openaiResp.ok) {
  console.error("OpenAI error", openaiJson);
  throw new Error(openaiJson.error?.message || "OpenAI request failed");
}

let aiText = (openaiJson.choices?.[0]?.message?.content || "").trim();

// enforce 150-character limit (safe unicode-aware truncation)
function truncateCharsUnicode(str, maxChars) {
  // split by code points to avoid breaking surrogate pairs
  const arr = Array.from(str);
  if (arr.length <= maxChars) return str;
  return arr.slice(0, maxChars).join("").trim() + "…";
}
aiText = truncateCharsUnicode(aiText, 150);
    // save query linking to user
    const saveResp = await fetch(`https://api.airtable.com/v0/${BASE_ID}/${encodeURIComponent(AIRTABLE_TABLE_USERS)}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${AIRTABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        fields: {
          Phone: phone,
          DOB: dob || "",
          Name: name || "",
          Prompt: prompt,
          Response: aiText
        }
      })
    });
    const saveJson = await saveResp.json();
    if (!saveResp.ok) {
      console.error("Airtable save query error", saveJson);
      return { statusCode: 500, body: "Failed saving query" };
    }

    return { statusCode: 200, body: JSON.stringify({ response: aiText }) };
  } catch (err) {
    console.error(err);
    const message = err instanceof Error ? err.message : String(err);
    return { statusCode: 500, body: JSON.stringify({ error: message }) };
  }
};
