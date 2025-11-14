// netlify/functions/verify-otp.js
const AIRTABLE_API_KEY = process.env.AIRTABLE_API_KEY;
const BASE_ID = process.env.AIRTABLE_BASE_ID;
const TABLE_OTPS = process.env.AIRTABLE_TABLE_OTPS || "OTPs";
const TABLE_USERS = process.env.AIRTABLE_TABLE_USERS || "Users";

export const handler = async (event) => {
  try {
    if (event.httpMethod !== "POST") return { statusCode: 405, body: "Method Not Allowed" };
    const { phone, otp, name, dob } = JSON.parse(event.body || "{}");
    if (!phone || !otp) return { statusCode: 400, body: "Missing phone or otp" };

    const filter = encodeURIComponent(`AND({Phone}='${phone}', {Used}=FALSE)`);
    const resp = await fetch(`https://api.airtable.com/v0/${BASE_ID}/${encodeURIComponent(TABLE_OTPS)}?filterByFormula=${filter}&sort[0][field]=Created&sort[0][direction]=desc&maxRecords=1`, {
      headers: { Authorization: `Bearer ${AIRTABLE_API_KEY}` },
    });
    const data = await resp.json();
    const rec = data.records && data.records[0];
    if (!rec) return { statusCode: 400, body: "No OTP found or already used" };

    const fields = rec.fields || {};
    const expiresAt = new Date(fields["Expires At"]);
    if (Date.now() > expiresAt.getTime()) return { statusCode: 400, body: "OTP expired" };
    if ((fields.OTP || "").toString() !== otp.toString()) return { statusCode: 400, body: "Invalid OTP" };

    // mark used
    await fetch(`https://api.airtable.com/v0/${BASE_ID}/${encodeURIComponent(TABLE_OTPS)}/${rec.id}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${AIRTABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ fields: { Used: true } }),
    });

    // upsert user
    const userFilter = encodeURIComponent(`{Phone}='${phone}'`);
    const uresp = await fetch(`https://api.airtable.com/v0/${BASE_ID}/${encodeURIComponent(TABLE_USERS)}?filterByFormula=${userFilter}&maxRecords=1`, {
      headers: { Authorization: `Bearer ${AIRTABLE_API_KEY}` },
    });
    const ujson = await uresp.json();
    if (ujson.records && ujson.records[0]) {
      const usr = ujson.records[0];
      await fetch(`https://api.airtable.com/v0/${BASE_ID}/${encodeURIComponent(TABLE_USERS)}/${usr.id}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${AIRTABLE_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ fields: { "Phone Verified": true } }),
      });
    } else {
      await fetch(`https://api.airtable.com/v0/${BASE_ID}/${encodeURIComponent(TABLE_USERS)}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${AIRTABLE_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ fields: { Name: name || "", DOB: dob || "", Phone: phone, "Phone Verified": true } }),
      });
    }

    return { statusCode: 200, body: JSON.stringify({ ok: true }) };
  } catch (err) {
    console.error(err);
    return { statusCode: 500, body: "Server error" };
  }
};
