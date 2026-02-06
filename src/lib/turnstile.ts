import { env } from "@/env";

export async function verifyTurnstileToken(token: string) {
  const secretKey = env.TURNSTILE_SECRET_KEY;
  if (!secretKey) return true; // 開発環境などでキーがない場合はスルー

  const formData = new FormData();
  formData.append('secret', secretKey);
  formData.append('response', token);

  try {
    const result = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      body: formData,
      method: 'POST',
    });

    const outcome = await result.json();
    return outcome.success;
  } catch (e) {
    console.error("Turnstile Verify Error:", e);
    return false;
  }
}