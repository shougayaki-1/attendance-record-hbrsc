// エディタ上の型エラーを回避するための暫定的な型定義
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type D1Database = any;

export interface Env {
  DB: D1Database;
  AUTH_KEY: string;
}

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
    const url = new URL(request.url);

    // 1. CORSヘッダー (必要に応じて調整)
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-Auth-Key",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    // 2. 認証チェック
    const authKey = request.headers.get('X-Auth-Key');
    if (!env.AUTH_KEY || authKey !== env.AUTH_KEY) {
      return new Response('Unauthorized', { status: 403, headers: corsHeaders });
    }

    // 3. GET: ログ取得 (Admin用)
    if (request.method === 'GET') {
      try {
        const limit = parseInt(url.searchParams.get('limit') || '50');
        const userId = url.searchParams.get('userId');
        const action = url.searchParams.get('action');

        let query = `SELECT * FROM audit_logs`;
        const params: (string | number)[] = [];
        const conditions: string[] = [];

        if (userId) {
          conditions.push("user_id = ?");
          params.push(userId);
        }
        if (action) {
          conditions.push("action = ?");
          params.push(action);
        }

        if (conditions.length > 0) {
          query += " WHERE " + conditions.join(" AND ");
        }

        query += ` ORDER BY id DESC LIMIT ?`;
        params.push(limit);

        const { results } = await env.DB.prepare(query).bind(...params).all();

        return new Response(JSON.stringify(results), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        return new Response(JSON.stringify({ error: msg }), { status: 500, headers: corsHeaders });
      }
    }

    // 4. POST: ログ保存
    if (request.method === 'POST') {
      try {
        const data = await request.json() as LogRequestData;
        const { userId, teamId, action, details, ip, status, environment } = data;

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
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        });

      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        return new Response(JSON.stringify({ error: msg }), { status: 500, headers: corsHeaders });
      }
    }

    return new Response('Method Not Allowed', { status: 405, headers: corsHeaders });
  },
};

export default worker;