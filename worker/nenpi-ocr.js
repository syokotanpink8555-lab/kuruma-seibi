// 燃費記録ツール（seibi-note.com/nenpi/）のメーター写真読み取り用 Cloudflare Worker
// - 受け取るもの: POST / 本文 = JPEG（スマホ側で長い辺1024pxに縮小済み、最大1.5MB）
// - 返すもの: {"odo": 96842} または {"odo": null}
// - AIのバインディング名は AI（Workers の設定 → バインディング → Workers AI）
// - 写真は保存しない。Freeプランなら1日10,000ニューロン（1回約29、1日約340回）を超えるとエラーで止まり、課金はされない
const MODEL = "@cf/meta/llama-3.2-11b-vision-instruct";
const ORIGINS = ["https://seibi-note.com", "http://localhost:8765"];
const PROMPT = "This is a photo of a car instrument cluster. What is the total odometer reading " +
  "(the number labeled ODO, in km)? Ignore the clock, trip meter and speedometer dial numbers. " +
  "Reply with only the digits, no commas. If you cannot read it, reply NONE.";

function cors(origin) {
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0],
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  };
}
function json(obj, status, origin) {
  return new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json", ...cors(origin) } });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
    if (request.method !== "POST") return json({ error: "method" }, 405, origin);
    if (!ORIGINS.includes(origin)) return json({ error: "origin" }, 403, origin);
    const buf = await request.arrayBuffer();
    if (buf.byteLength < 1000 || buf.byteLength > 1500000) return json({ error: "size" }, 413, origin);
    const b = new Uint8Array(buf);
    if (!(b[0] === 0xff && b[1] === 0xd8)) return json({ error: "jpeg" }, 415, origin);
    let r;
    try {
      r = await env.AI.run(MODEL, { image: [...b], prompt: PROMPT, max_tokens: 20 });
    } catch (e) {
      // 無料枠を使い切ったときなど
      return json({ error: "ai", detail: String(e && e.message || e).slice(0, 120) }, 503, origin);
    }
    let txt = r && typeof r.response === "string" ? r.response : "";
    if (!txt && r && r.choices && r.choices[0] && r.choices[0].message) txt = String(r.choices[0].message.content || "");
    const m = txt.replace(/[,\s]/g, "").match(/\d{1,7}/);
    return json({ odo: m ? Number(m[0]) : null }, 200, origin);
  },
};
