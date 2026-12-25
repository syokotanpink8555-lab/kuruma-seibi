// 燃費記録ツール（seibi-note.com/nenpi/）のメーター写真読み取り用 Cloudflare Worker
// - 受け取るもの: POST / 本文 = JPEG（スマホ側で長い辺1024pxに縮小済み、最大1.5MB）
// - POST /        メーター → {"odo": 96842} または {"odo": null}
// - POST /receipt レシート → {"liters": 30.52, "yen": 5249, "unit": 172, "date": "2026-12-20"}（読めないものは null。確かめはアプリ側）
// - AIのバインディング名は AI（Workers の設定 → バインディング → Workers AI）
// - 写真は保存しない。Freeプランなら1日10,000ニューロン（1回約29、1日約340回）を超えるとエラーで止まり、課金はされない
const MODEL = "@cf/meta/llama-3.2-11b-vision-instruct";
const ORIGINS = ["https://seibi-note.com", "http://localhost:8765"];
const PROMPT = "This is a photo of a car instrument cluster. What is the total odometer reading " +
  "(the number labeled ODO, in km)? Ignore the clock, trip meter and speedometer dial numbers. " +
  "Reply with only the digits, no commas. If you cannot read it, reply NONE.";
// 12/26 合成レシート4枚で試した形。ふつうに頼むと文章で答えることが多いので、JSONの形（response_format）を指定する。
// 金額を数で受けると「7,593」がカンマで切れて 7 になるので、「カンマなしの数字で」と頼む。オイル交換込みのレシートは金額を外すが、アプリ側の確かめ（1Lあたり100〜300円）で弾く
const PROMPT_RECEIPT = "This is a photo of a Japanese gas station receipt. Find the fuel line (レギュラー, ハイオク or 軽油). " +
  "liters = fuel amount in liters. yen = price paid for the fuel in yen, written as digits only without the comma (¥7,593 -> 7593). " +
  "unit = price per liter in yen. date = YYYY-MM-DD. Use null for anything you cannot read.";
const SCHEMA = { name: "receipt", schema: { type: "object", required: ["liters", "yen", "unit", "date"], properties: {
  liters: { type: ["number", "null"] }, yen: { type: ["integer", "null"] }, unit: { type: ["number", "null"] }, date: { type: ["string", "null"] } } } };
function day(v) {  // 2026-12-15 / 2026/12/15 08:05 / 26.12.15 → 2026-12-15
  const m = typeof v === "string" && v.match(/^(20\d\d|\d\d)[.\/\-年](\d{1,2})[.\/\-月](\d{1,2})/);
  if (!m) return null;
  const y = m[1].length === 2 ? "20" + m[1] : m[1], mo = +m[2], d = +m[3];
  return mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null;
}
function num(v) { const n = typeof v === "string" ? Number(v.replace(/[,¥円\s]/g, "")) : v; return typeof n === "number" && isFinite(n) && n > 0 ? n : null; }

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
    const receipt = new URL(request.url).pathname === "/receipt";
    let r;
    try {
      r = await env.AI.run(MODEL, receipt
        ? { image: [...b], prompt: PROMPT_RECEIPT, max_tokens: 160, response_format: { type: "json_schema", json_schema: SCHEMA } }
        : { image: [...b], prompt: PROMPT, max_tokens: 20 });
    } catch (e) {
      // 無料枠を使い切ったときなど
      return json({ error: "ai", detail: String(e && e.message || e).slice(0, 120) }, 503, origin);
    }
    let res = r && r.response !== undefined ? r.response : r && r.choices && r.choices[0] && r.choices[0].message ? r.choices[0].message.content : "";
    if (receipt) {
      let o = res && typeof res === "object" ? res : {};
      if (typeof res === "string") {
        // 念のため：文字で返ってきたとき。数字の中のカンマを取り、途中で切れていても読む
        const j = res.replace(/(\d),(?=\d{3}\b)/g, "$1").match(/\{[^{}]*(\}|$)/);
        if (j) { try { o = JSON.parse(j[0]); } catch (e) {
          for (const k of ["liters", "yen", "unit", "date"]) { const m = j[0].match(new RegExp('"' + k + '"\\s*:\\s*"?([^",}]+)')); if (m) o[k] = m[1].trim(); }
        } }
      }
      return json({ liters: num(o.liters), yen: num(o.yen), unit: num(o.unit), date: day(o.date) }, 200, origin);
    }
    const txt = String(res || "");
    const m = txt.replace(/[,\s]/g, "").match(/\d{1,7}/);
    return json({ odo: m ? Number(m[0]) : null }, 200, origin);
  },
};
