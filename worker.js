const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // 저장된 기록 목록
    if (path === "/api/records" && request.method === "GET") {
      const result = await env.DB.prepare(
        `SELECT id, created_at, total_cash, total_sales
         FROM saved_records
         ORDER BY id DESC`
      ).all();

      return json({ records: result.results });
    }

    // 새 기록 저장
    if (path === "/api/records" && request.method === "POST") {
      try {
        const body = await request.json();

        if (!body.data || typeof body.data !== "object") {
          return json({ error: "저장할 데이터가 없습니다." }, 400);
        }

        const totalCash = Number(body.totalCash) || 0;
        const totalSales = Number(body.totalSales) || 0;

        const result = await env.DB.prepare(
          `INSERT INTO saved_records
           (created_at, total_cash, total_sales, data)
           VALUES (?, ?, ?, ?)`
        ).bind(
          new Date().toISOString(),
          totalCash,
          totalSales,
          JSON.stringify(body.data)
        ).run();

        return json({
          success: true,
          id: result.meta.last_row_id
        });
      } catch (error) {
        return json({ error: "저장에 실패했습니다." }, 500);
      }
    }

    // 개별 기록 조회 및 삭제
    const match = path.match(/^\/api\/records\/(\d+)$/);

    if (match) {
      const id = Number(match[1]);

      if (request.method === "GET") {
        const record = await env.DB.prepare(
          `SELECT * FROM saved_records WHERE id = ?`
        ).bind(id).first();

        if (!record) {
          return json({ error: "기록을 찾을 수 없습니다." }, 404);
        }

        return json({
          ...record,
          data: JSON.parse(record.data)
        });
      }

      if (request.method === "DELETE") {
        await env.DB.prepare(
          `DELETE FROM saved_records WHERE id = ?`
        ).bind(id).run();

        return json({ success: true });
      }
    }

    // 나머지 주소는 기존 웹사이트로 전달
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return json({ error: "Not found" }, 404);
  }
};
