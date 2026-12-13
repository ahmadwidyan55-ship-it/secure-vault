/**
 * Groq LLM client — AI Security Report Narasi
 *
 * PRIVACY RULE: File ini TIDAK BOLEH menerima atau mengirimkan plaintext
 * password, username, atau notes ke Groq API.
 * Hanya metadata aman yang dikirim: nama service, kategori, jumlah hari,
 * skor, dan jumlah agregat.
 */

import Groq from "groq-sdk";

const apiKey = import.meta.env["VITE_GROQ_API_KEY"] as string | undefined;

/** Metadata satu credential yang aman dikirim ke LLM — tanpa plaintext credential. */
export interface CredentialMeta {
  service_name: string;
  category: string;
  /** Jumlah hari sejak password terakhir diubah. */
  days_since_update: number;
  /** Skor entropy strength (0–4). */
  strength_score: number;
  /** true jika password sama dipakai di service lain. */
  is_reused: boolean;
}

export interface SecurityContext {
  score: number;
  level: string;
  total: number;
  weak_count: number;
  reused_count: number;
  stale_count: number;
  /** Metadata credential yang bermasalah saja (weak/reused/stale). */
  flagged: CredentialMeta[];
}

export interface AiReport {
  summary: string;
  top_risks: string[];
  recommendations: string[];
}

/**
 * Minta Groq LLM untuk menghasilkan narasi security report.
 * Melempar error jika API key tidak diset atau request gagal.
 */
export async function generateSecurityReport(ctx: SecurityContext): Promise<AiReport> {
  if (!apiKey || apiKey === "your_groq_api_key_here") {
    throw new Error("GROQ_API_KEY belum diset. Tambahkan VITE_GROQ_API_KEY di file .env Anda.");
  }

  const client = new Groq({ apiKey, dangerouslyAllowBrowser: true });

  const prompt = buildPrompt(ctx);

  const completion = await client.chat.completions.create({
    model: "openai/gpt-oss-120b",
    messages: [
      {
        role: "system",
        content:
          "Kamu adalah asisten keamanan siber untuk aplikasi password manager bernama SecureVault. " +
          "Tugas kamu adalah menganalisis metadata keamanan vault pengguna dan memberikan laporan " +
          "dalam Bahasa Indonesia yang jelas, ringkas, dan actionable. " +
          "PENTING: Kamu tidak menerima dan tidak boleh meminta plaintext password. " +
          "Fokus pada pola risiko, bukan detail individual. " +
          "Gunakan tone yang membantu dan tidak menghakimi. " +
          "Selalu balas dalam format JSON yang valid sesuai schema yang diminta.",
      },
      {
        role: "user",
        content: prompt,
      },
    ],
    temperature: 0.4,
    max_tokens: 1024,
    response_format: { type: "json_object" },
  });

  const raw = completion.choices[0]?.message?.content;
  if (!raw) throw new Error("Groq tidak mengembalikan respons.");

  const parsed = JSON.parse(raw) as Partial<AiReport>;

  return {
    summary: parsed.summary ?? "Tidak ada ringkasan.",
    top_risks: Array.isArray(parsed.top_risks) ? parsed.top_risks : [],
    recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
  };
}

function buildPrompt(ctx: SecurityContext): string {
  // Kelompokkan flagged items per masalah untuk ringkasan yang lebih mudah dibaca LLM
  const weakServices = ctx.flagged
    .filter((c) => c.strength_score < 2)
    .map((c) => `${c.service_name} (${c.category}, skor: ${c.strength_score}/4)`);

  const reusedServices = ctx.flagged
    .filter((c) => c.is_reused)
    .map((c) => `${c.service_name} (${c.category})`);

  const staleServices = ctx.flagged
    .filter((c) => c.days_since_update >= 180)
    .map((c) => `${c.service_name} (${c.category}, ${c.days_since_update} hari)`);

  return `
Analisis kondisi keamanan vault password pengguna berdasarkan metadata berikut.
JANGAN menyebut atau meminta plaintext password — kamu memang tidak menerimanya.

## Ringkasan Vault
- Total credential: ${ctx.total}
- Security score: ${ctx.score}/100 (${ctx.level})
- Password lemah (entropy rendah): ${ctx.weak_count}
- Password reused (dipakai ulang): ${ctx.reused_count}
- Password stale (180+ hari): ${ctx.stale_count}

## Detail Credential Bermasalah (metadata saja)

**Password Lemah:**
${weakServices.length > 0 ? weakServices.map((s) => `- ${s}`).join("\n") : "- Tidak ada"}

**Password Reused:**
${reusedServices.length > 0 ? reusedServices.map((s) => `- ${s}`).join("\n") : "- Tidak ada"}

**Password Stale:**
${staleServices.length > 0 ? staleServices.map((s) => `- ${s}`).join("\n") : "- Tidak ada"}

## Instruksi Output
Balas dengan JSON berikut (Bahasa Indonesia):
{
  "summary": "1–3 kalimat ringkasan kondisi keamanan vault secara keseluruhan",
  "top_risks": ["risiko paling kritis 1", "risiko paling kritis 2", "risiko paling kritis 3"],
  "recommendations": ["rekomendasi aksi konkret 1", "rekomendasi aksi konkret 2", "rekomendasi aksi konkret 3"]
}
`.trim();
}
