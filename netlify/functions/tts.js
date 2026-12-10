const { MsEdgeTTS, OUTPUT_FORMAT } = require("msedge-tts");

const VOICES = [
  "id-ID-ArdiNeural", "id-ID-GadisNeural",
  "en-US-GuyNeural", "en-US-AriaNeural", "en-US-AnaNeural", "en-GB-RyanNeural",
  "ar-SA-HamedNeural", "ar-SA-ZariyahNeural"
];
const MAX_CHARS = 3000;

const json = (statusCode, obj) => ({
  statusCode,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(obj)
});

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "Gunakan metode POST." });

  let body;
  try { body = JSON.parse(event.body || "{}"); }
  catch { return json(400, { error: "Data yang dikirim tidak valid." }); }

  const text = String(body.text || "").trim().slice(0, MAX_CHARS);
  if (!text) return json(400, { error: "Naskah masih kosong." });

  const voice = VOICES.includes(body.voice) ? body.voice : VOICES[0];
  const pitch = /^[+-]\d{1,2}Hz$/.test(body.pitch) ? body.pitch : "+0Hz";
  const rate = /^[+-]\d{1,2}%$/.test(body.rate) ? body.rate : "+0%";

  try {
    const tts = new MsEdgeTTS();
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const result = tts.toStream(text, { pitch, rate });
    const stream = result.audioStream || result;

    const chunks = [];
    await new Promise((resolve, reject) => {
      stream.on("data", (c) => chunks.push(c));
      stream.on("end", resolve);
      stream.on("error", reject);
    });

    const audio = Buffer.concat(chunks);
    if (!audio.length) return json(502, { error: "Layanan suara tidak mengirim audio. Coba lagi." });

    return {
      statusCode: 200,
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
      body: audio.toString("base64"),
      isBase64Encoded: true
    };
  } catch (err) {
    console.error("TTS error:", err);
    return json(502, { error: "Gagal membuat suara. Coba lagi sebentar lagi." });
  }
};
