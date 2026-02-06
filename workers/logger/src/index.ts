// エディタ上の型エラーを回避するための暫定的な型定義
// 本来は `npm install -D @cloudflare/workers-types` を行い tsconfig.json を設定してください
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type D1Database = any;

export interface Env {
  DB: D1Database;
  AUTH_KEY: string; // 認証用キー（環境変数）
}

// リクエストデータの型定義を作成
type LogRequestData = {
  userId?: string;
  teamId?: string;
  action: string;
  details?: unknown;
  ip?: string;
  status?: string;
  environment?: string;
};

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    // POST以外は拒否
    if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });

    // 簡易認証 (アプリ側と同じキーを持っているか)
    const authKey = request.headers.get('X-Auth-Key');
    if (!env.AUTH_KEY || authKey !== env.AUTH_KEY) {
      return new Response('Unauthorized', { status: 403 });
    }

    try {
      // json() はジェネリックを受け取らないため、キャストを使用
      const data = await request.json() as LogRequestData;
      
      const { userId, teamId, action, details, ip, status, environment } = data;

      // D1への書き込み
      await env.DB.prepare(
        `INSERT INTO audit_logs (timestamp, user_id, team_id, action, details, ip_address, status, environment) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        new Date().toISOString(),
        userId || null,
        teamId || null,
        action,
        JSON.stringify(details || {}),
        ip || 'unknown',
        status || 'info',
        environment || 'production'
      )
      .run();

      return new Response(JSON.stringify({ success: true }), { 
        headers: { 'Content-Type': 'application/json' } 
      });

    } catch (e: unknown) {
      // error型を特定してメッセージを取得
      const errorMessage = e instanceof Error ? e.message : String(e);
      return new Response(JSON.stringify({ error: errorMessage }), { status: 500 });
    }
  },
};

// 名前付き変数としてエクスポート (import/no-anonymous-default-export 対策)
export default worker;