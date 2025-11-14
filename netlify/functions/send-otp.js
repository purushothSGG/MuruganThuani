const AIRTABLE_API_KEY = process.env.AIRTABLE_API_KEY;
const BASE_ID = process.env.AIRTABLE_BASE_ID;
const TABLE_OTPS = process.env.AIRTABLE_TABLE_OTPS || "OTPs";
const SMS_API_KEY = process.env.SMSLOCAL_API_KEY;
const SMS_SENDER = process.env.SMSLOCAL_SENDER || "DEMOID";
const OTP_TTL_MINUTES = Number(process.env.OTP_TTL_MINUTES || 5);

export const handler = async (event) => {
  try {
    console.log("DEBUG send-otp start", { DEBUG_API: process.env.DEBUG_API === "true" });
    if (event.httpMethod !== "POST") return { statusCode: 405, body: "Method Not Allowed" };
    const { phone, name, dob } = JSON.parse(event.body || "{}");
    console.log("payload", { phone, name, dob });

    if (!phone) return { statusCode: 400, body: "Missing phone" };

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000).toISOString();

    if (process.env.DEBUG_API === "true") {
      // don't call Airtable/SMS — return what we would send
      return {
        statusCode: 200,
        body: JSON.stringify({
          debug: true,
          otp,
          expiresAt,
          airtable: {
            table: TABLE_OTPS,
            fields: { Phone: phone, OTP: otp, "Expires At": expiresAt, Used: false, Name: name || "", DOB: dob || "" }
          },
          sms: {
            url: `https://smslocal.in/http-api.php?apikey=${encodeURIComponent(SMS_API_KEY||"NO_KEY")}&sender=${encodeURIComponent(SMS_SENDER)}&number=${encodeURIComponent(phone)}&message=${encodeURIComponent(`Your OTP is ${otp}`)}`
          }
        })
      };
    }
    //console.log(`https://api.airtable.com/v0/${BASE_ID}/${encodeURIComponent(TABLE_OTPS)}`);
    //console.log(JSON.stringify({ fields: { Phone: phone, OTP: otp, "Expires At": expiresAt, Used: false, Name: name||"", DOB: dob||"" } }));
    // --- normal flow: save to Airtable
    const airtResp = await fetch(`https://api.airtable.com/v0/${BASE_ID}/${encodeURIComponent(TABLE_OTPS)}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${AIRTABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ fields: { Phone: phone, OTP: otp, "Expires At": expiresAt, Used: false, Name: name||"", DOB: dob||"" } })
    });

    const airtJson = await airtResp.json();
    console.log("airtable resp", airtResp.status, airtJson);
    if (!airtrRespOk(airtResp, airtJson)) return { statusCode: 500, body: JSON.stringify({ error: "Airtable save failed", airtJson }) };

    const msg = encodeURIComponent(`Your OTP for Devam is ${otp}. It expires in ${OTP_TTL_MINUTES} minutes.`);
    const smsUrl = `https://app.smslocal.in/api/smsapi?key=${encodeURIComponent(SMS_API_KEY)}&route=2&sender=${encodeURIComponent(SMS_SENDER)}&number=${encodeURIComponent(phone)}&sms=${msg}`;
    console.log(smsUrl);
    const smsResp = await fetch(smsUrl);
    const smsText = await smsResp.text();
    console.log("smsResp", smsResp.status, smsText);
    if (!smsResp.ok) return { statusCode: 500, body: JSON.stringify({ error: "SMS send failed", smsText }) };

    return { statusCode: 200, body: JSON.stringify({ ok: true }) };
  } catch (err) {
    console.error("send-otp error", err);
    const message = err instanceof Error ? err.message : String(err);
    return { statusCode: 500, body: JSON.stringify({ error: message }) };
  }

  function airtrRespOk(resp, json) { return resp.ok && !(json && json.error); }
};
