import { Router } from "express";
import { pool } from "@workspace/db";
import { requireAuth, AuthRequest } from "../middlewares/auth";
import { Response } from "express";

const router = Router();

function requireAdmin(req: AuthRequest, res: Response, next: any) {
  if (req.userRole !== "admin") { res.status(403).json({ message: "Chỉ admin" }); return; }
  next();
}
function requireSeller(req: AuthRequest, res: Response, next: any) {
  if (req.userRole !== "seller" && req.userRole !== "admin") { res.status(403).json({ message: "Chỉ seller" }); return; }
  next();
}

// ── Init tables ───────────────────────────────────────────────────────────────
(async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS content_templates (
      id SERIAL PRIMARY KEY,
      type TEXT NOT NULL,
      platform TEXT,
      category TEXT,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      emoji TEXT DEFAULT '✨',
      tags TEXT[] DEFAULT '{}',
      is_active BOOLEAN DEFAULT true,
      sort_order INT DEFAULT 0,
      use_count INT DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS content_keywords (
      id SERIAL PRIMARY KEY,
      keyword TEXT NOT NULL,
      category TEXT NOT NULL,
      volume TEXT DEFAULT 'medium',
      competition TEXT DEFAULT 'medium',
      platform TEXT DEFAULT 'shopee',
      tips TEXT,
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS content_events (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      event_date DATE NOT NULL,
      event_type TEXT DEFAULT 'promotion',
      platforms TEXT[] DEFAULT '{}',
      content_ideas JSONB DEFAULT '[]',
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS content_ideas (
      id SERIAL PRIMARY KEY,
      seller_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT,
      platform TEXT DEFAULT 'facebook',
      status TEXT DEFAULT 'draft',
      scheduled_for DATE,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // Seed default templates if empty
  const { rows } = await pool.query("SELECT COUNT(*) AS cnt FROM content_templates");
  if (parseInt(rows[0].cnt) === 0) {
    await pool.query(`
      INSERT INTO content_templates (type, platform, category, title, body, emoji, tags, sort_order) VALUES
      ('description', 'shopee', 'thoi-trang', 'Mô tả thời trang chuẩn', $1, '👗', '{thời trang, quần áo}', 1),
      ('description', 'shopee', 'dien-tu', 'Mô tả điện tử chi tiết', $2, '📱', '{điện tử, công nghệ}', 2),
      ('description', 'shopee', 'lam-dep', 'Mô tả làm đẹp nổi bật', $3, '💄', '{làm đẹp, mỹ phẩm}', 3),
      ('hashtag', null, 'thoi-trang', 'Hashtag thời trang viral', $4, '#', '{hashtag, thời trang}', 1),
      ('hashtag', null, 'dien-tu', 'Hashtag công nghệ trending', $5, '#', '{hashtag, công nghệ}', 2),
      ('hashtag', null, 'lam-dep', 'Hashtag làm đẹp phổ biến', $6, '#', '{hashtag, làm đẹp}', 3),
      ('video_script', 'tiktok', null, 'Kịch bản Review sản phẩm', $7, '🎬', '{review, tiktok}', 1),
      ('video_script', 'tiktok', null, 'Kịch bản Unboxing hấp dẫn', $8, '📦', '{unboxing, tiktok}', 2),
      ('video_script', 'tiktok', null, 'Kịch bản So sánh đối thủ', $9, '⚖️', '{so sánh, tiktok}', 3)
    `,
    [
      // description templates
      `✨ [TÊN SẢN PHẨM] - Phong cách thời thượng, chất lượng vượt trội!\n\n🌟 Điểm nổi bật:\n• Chất liệu cao cấp, thoáng mát\n• Thiết kế hiện đại, phù hợp nhiều dịp\n• Size đa dạng, dễ phối đồ\n\n💎 Tại sao chọn chúng tôi?\n✅ Hàng chính hãng 100%\n✅ Đổi trả trong 7 ngày\n✅ Giao hàng toàn quốc\n\n🔥 Hoàn tiền [HOA_HONG]% khi mua qua link: [LINK]`,
      `📱 [TÊN SẢN PHẨM] - Công nghệ đỉnh cao, trải nghiệm vượt trội!\n\n⚡ Thông số kỹ thuật:\n• [THÔNG SỐ 1]\n• [THÔNG SỐ 2]\n• [THÔNG SỐ 3]\n\n🛡️ Bảo hành chính hãng 12 tháng\n📦 Hộp đầy đủ phụ kiện\n🚀 Giao hàng nhanh toàn quốc\n\n💸 Hoàn tiền [HOA_HONG]% qua link: [LINK]`,
      `💄 [TÊN SẢN PHẨM] - Bí quyết làm đẹp của hàng triệu chị em!\n\n✨ Công dụng:\n• [CÔNG DỤNG 1]\n• [CÔNG DỤNG 2]\n• Kết quả thấy rõ sau [X] ngày\n\n🌿 Thành phần tự nhiên, an toàn với mọi loại da\n🏆 Được chuyên gia khuyên dùng\n💯 Cam kết chính hãng\n\n🎁 Hoàn tiền [HOA_HONG]%: [LINK]`,
      // hashtag templates
      `#thờitrang #outfit #ootd #style #fashion #quầnáo #váyđầm #áothun #xuhướng #shopping #shopeevn #hoàn_tiền #deal #[TÊN_SẢN_PHẨM] #mua_sắm_thông_minh`,
      `#congnghe #smartphone #điệnthoại #laptop #gadget #tech #review #unboxing #chínhhãng #shopeevn #hoàn_tiền #[TÊN_SẢN_PHẨM]`,
      `#làmđẹp #skincare #makeup #mỹphẩm #beauty #chămsóc_da #trangđiểm #son #kem #serum #shopeevn #hoàn_tiền #[TÊN_SẢN_PHẨM]`,
      // video scripts
      `🎬 KỊCH BẢN REVIEW [TÊN SẢN PHẨM]\n\n[0-3s] HOOK:\n"Mình đã dùng [TÊN SẢN PHẨM] được [X] tuần và đây là kết quả..."\n\n[3-15s] VẤN ĐỀ:\n"Trước đây mình toàn gặp vấn đề [VẤN ĐỀ], thử đủ thứ mà không ổn..."\n\n[15-40s] GIẢI PHÁP:\n"Cho đến khi thử [TÊN SẢN PHẨM] này. [TÍNH NĂNG 1], [TÍNH NĂNG 2], [TÍNH NĂNG 3]"\n\n[40-50s] BẰNG CHỨNG:\n"Đây là kết quả thực tế sau [X] ngày dùng..." (show before/after)\n\n[50-60s] CTA:\n"Link mua có hoàn tiền [HOA_HONG]% ở bio nhé! Nhớ dùng link của mình để được hoàn tiền tự động!"`,
      `📦 KỊCH BẢN UNBOXING [TÊN SẢN PHẨM]\n\n[0-3s] HOOK:\n"Hôm nay mình unbox [TÊN SẢN PHẨM] - liệu có đáng tiền không?"\n\n[3-20s] MỞ HỘP:\n"Packaging rất chắc chắn, [MÔ TẢ ĐÓNG GÓI]..."\n"Bên trong có: [PHỤ KIỆN 1], [PHỤ KIỆN 2]..."\n\n[20-45s] ĐÁNH GIÁ:\n"Chất lượng: [NHẬN XÉT]\nThiết kế: [NHẬN XÉT]\nGiá trị: [NHẬN XÉT]"\n\n[45-55s] KẾT LUẬN:\n"Rating [X]/10 - [LÝ DO]"\n\n[55-60s] CTA:\n"Mua qua link bio được hoàn [HOA_HONG]% ngay nhé!"`,
      `⚖️ KỊCH BẢN SO SÁNH\n\n[0-3s] HOOK:\n"[SẢN PHẨM A] vs [SẢN PHẨM B] - Cái nào đáng mua hơn?"\n\n[3-30s] SO SÁNH:\nTiêu chí 1: A [ĐIỂM] vs B [ĐIỂM]\nTiêu chí 2: A [ĐIỂM] vs B [ĐIỂM]\nTiêu chí 3: A [ĐIỂM] vs B [ĐIỂM]\nGiá: A [GIÁ] vs B [GIÁ]\n\n[30-50s] KẾT QUẢ:\n"Winner: [TÊN SẢN PHẨM] vì [LÝ DO]"\n"Nếu budget eo hơn thì chọn [X]"\n\n[50-60s] CTA:\n"Link cả 2 đều ở bio, mua qua link mình được hoàn tiền nhé!"`
    ]);

    // Seed keywords
    await pool.query(`
      INSERT INTO content_keywords (keyword, category, volume, competition, platform, tips) VALUES
      ('váy đầm dự tiệc', 'thoi-trang', 'high', 'high', 'shopee', 'Dùng vào đầu mô tả và tiêu đề sản phẩm'),
      ('áo thun nam uniqlo', 'thoi-trang', 'high', 'high', 'shopee', 'Thêm size và màu sắc cụ thể để tăng CTR'),
      ('điện thoại giá rẻ', 'dien-tu', 'high', 'high', 'shopee', 'Kết hợp với từ khóa dài hơn: giá rẻ dưới 3 triệu'),
      ('tai nghe bluetooth', 'dien-tu', 'high', 'medium', 'shopee', 'Thêm thương hiệu và model cụ thể'),
      ('kem dưỡng da mặt', 'lam-dep', 'high', 'high', 'shopee', 'Thêm loại da: da dầu, da khô, da hỗn hợp'),
      ('son môi lì', 'lam-dep', 'medium', 'medium', 'shopee', 'Thêm màu sắc cụ thể và thương hiệu'),
      ('đồng hồ nam chính hãng', 'phu-kien', 'high', 'high', 'shopee', 'Thêm mức giá: dưới 500k, 1-2 triệu'),
      ('balo laptop', 'phu-kien', 'medium', 'medium', 'shopee', 'Thêm dung tích và chất liệu'),
      ('review son 3ce', 'lam-dep', 'high', 'low', 'tiktok', 'Hashtag: #son3ce #review #makeup'),
      ('unboxing điện thoại', 'dien-tu', 'high', 'low', 'tiktok', 'Hashtag: #unboxing #smartphone #tech')
    `);

    // Seed events
    await pool.query(`
      INSERT INTO content_events (title, description, event_date, event_type, platforms, content_ideas) VALUES
      ('11.11 Mega Sale', 'Ngày hội mua sắm lớn nhất năm', '2026-11-11', 'promotion', '{facebook,tiktok,zalo}', '["Đếm ngược 11.11", "Top deal hoàn tiền cao nhất", "Combo sản phẩm tiết kiệm", "Live stream unboxing"]'),
      ('Tết Nguyên Đán 2027', 'Mùa mua sắm Tết', '2027-01-29', 'holiday', '{facebook,zalo}', '["Quà Tết cho gia đình", "Trang phục áo dài Tết", "Đồ trang trí nhà cửa", "Combo quà biếu"]'),
      ('Valentine 14/2', 'Ngày lễ tình nhân', '2027-02-14', 'holiday', '{facebook,tiktok,zalo}', '["Quà tặng người yêu", "Review đồng hồ cặp đôi", "Set nước hoa lãng mạn"]'),
      ('8/3 Ngày Phụ nữ', 'Ngày quốc tế phụ nữ', '2027-03-08', 'holiday', '{facebook,zalo}', '["Quà tặng mẹ và vợ", "Set skincare cao cấp", "Voucher spa & làm đẹp"]'),
      ('12.12 Year-End Sale', 'Sale cuối năm lớn nhất', '2026-12-12', 'promotion', '{facebook,tiktok,zalo}', '["Top sản phẩm bán chạy 2026", "Đếm ngược deal hot", "Flash sale theo giờ"]'),
      ('Ngày Độc thân 11/11 TikTok', 'Trend TikTok mua sắm', '2026-11-10', 'trend', '{tiktok}', '["Challenge unboxing", "So sánh giá trước sau sale", "Top 5 deal đáng mua"]')
    `);
  }
})().catch(console.error);

// ─────────────────────────────────────────────────────────────────────────────
// PUBLIC / SELLER: Templates
// ─────────────────────────────────────────────────────────────────────────────

router.get("/templates", requireAuth, async (req: AuthRequest, res) => {
  const { type, platform, category } = req.query as Record<string, string>;
  let q = "SELECT * FROM content_templates WHERE is_active = true";
  const params: string[] = [];
  if (type) { params.push(type); q += ` AND type = $${params.length}`; }
  if (platform) { params.push(platform); q += ` AND (platform = $${params.length} OR platform IS NULL)`; }
  if (category) { params.push(category); q += ` AND (category = $${params.length} OR category IS NULL)`; }
  q += " ORDER BY sort_order ASC, created_at ASC";
  const { rows } = await pool.query(q, params);
  res.json(rows);
});

router.post("/templates/:id/use", requireAuth, requireSeller, async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  await pool.query("UPDATE content_templates SET use_count = use_count + 1 WHERE id = $1", [id]);
  res.json({ ok: true });
});

// ─────────────────────────────────────────────────────────────────────────────
// PUBLIC / SELLER: Keywords
// ─────────────────────────────────────────────────────────────────────────────

router.get("/keywords", requireAuth, async (req: AuthRequest, res) => {
  const { category, platform } = req.query as Record<string, string>;
  let q = "SELECT * FROM content_keywords WHERE is_active = true";
  const params: string[] = [];
  if (category) { params.push(category); q += ` AND category = $${params.length}`; }
  if (platform) { params.push(platform); q += ` AND platform = $${params.length}`; }
  q += " ORDER BY volume DESC, keyword ASC";
  const { rows } = await pool.query(q, params);
  res.json(rows);
});

// ─────────────────────────────────────────────────────────────────────────────
// PUBLIC / SELLER: Events
// ─────────────────────────────────────────────────────────────────────────────

router.get("/events", requireAuth, async (req: AuthRequest, res) => {
  const { month, year } = req.query as Record<string, string>;
  let q = "SELECT * FROM content_events WHERE is_active = true";
  const params: unknown[] = [];
  if (month && year) {
    params.push(parseInt(year)); params.push(parseInt(month));
    q += ` AND EXTRACT(YEAR FROM event_date) = $1 AND EXTRACT(MONTH FROM event_date) = $2`;
  }
  q += " ORDER BY event_date ASC";
  const { rows } = await pool.query(q, params);
  res.json(rows);
});

// ─────────────────────────────────────────────────────────────────────────────
// SELLER: Ideas
// ─────────────────────────────────────────────────────────────────────────────

router.get("/ideas", requireAuth, requireSeller, async (req: AuthRequest, res) => {
  const { rows } = await pool.query(
    "SELECT * FROM content_ideas WHERE seller_id = $1 ORDER BY created_at DESC",
    [req.userId]
  );
  res.json(rows);
});

router.post("/ideas", requireAuth, requireSeller, async (req: AuthRequest, res) => {
  const { title, description, platform, scheduledFor } = req.body as Record<string, string>;
  if (!title?.trim()) { res.status(400).json({ message: "Tiêu đề không được để trống" }); return; }
  const { rows } = await pool.query(
    "INSERT INTO content_ideas (seller_id, title, description, platform, scheduled_for) VALUES ($1,$2,$3,$4,$5) RETURNING *",
    [req.userId, title.trim(), description ?? null, platform ?? "facebook", scheduledFor ?? null]
  );
  res.status(201).json(rows[0]);
});

router.patch("/ideas/:id", requireAuth, requireSeller, async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  const { title, description, platform, status, scheduledFor } = req.body as Record<string, string>;
  const { rows } = await pool.query(
    `UPDATE content_ideas SET
      title = COALESCE($1, title),
      description = COALESCE($2, description),
      platform = COALESCE($3, platform),
      status = COALESCE($4, status),
      scheduled_for = COALESCE($5::DATE, scheduled_for),
      updated_at = NOW()
    WHERE id = $6 AND seller_id = $7 RETURNING *`,
    [title ?? null, description ?? null, platform ?? null, status ?? null, scheduledFor ?? null, id, req.userId]
  );
  if (!rows.length) { res.status(404).json({ message: "Không tìm thấy" }); return; }
  res.json(rows[0]);
});

router.delete("/ideas/:id", requireAuth, requireSeller, async (req: AuthRequest, res) => {
  await pool.query("DELETE FROM content_ideas WHERE id = $1 AND seller_id = $2", [parseInt(req.params.id), req.userId]);
  res.json({ ok: true });
});

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN: Templates CRUD
// ─────────────────────────────────────────────────────────────────────────────

router.get("/admin/templates", requireAuth, requireAdmin, async (_req, res) => {
  const { rows } = await pool.query("SELECT * FROM content_templates ORDER BY sort_order ASC, created_at DESC");
  res.json(rows);
});

router.post("/admin/templates", requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const { type, platform, category, title, body, emoji, tags, sortOrder } = req.body;
  if (!type || !title || !body) { res.status(400).json({ message: "Thiếu dữ liệu" }); return; }
  const { rows } = await pool.query(
    "INSERT INTO content_templates (type, platform, category, title, body, emoji, tags, sort_order) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *",
    [type, platform ?? null, category ?? null, title, body, emoji ?? "✨", tags ?? [], sortOrder ?? 0]
  );
  res.status(201).json(rows[0]);
});

router.put("/admin/templates/:id", requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const { type, platform, category, title, body, emoji, tags, sortOrder, isActive } = req.body;
  const { rows } = await pool.query(
    `UPDATE content_templates SET type=$1,platform=$2,category=$3,title=$4,body=$5,emoji=$6,tags=$7,sort_order=$8,is_active=$9,updated_at=NOW()
     WHERE id=$10 RETURNING *`,
    [type, platform ?? null, category ?? null, title, body, emoji ?? "✨", tags ?? [], sortOrder ?? 0, isActive ?? true, parseInt(req.params.id)]
  );
  if (!rows.length) { res.status(404).json({ message: "Không tìm thấy" }); return; }
  res.json(rows[0]);
});

router.delete("/admin/templates/:id", requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  await pool.query("DELETE FROM content_templates WHERE id = $1", [parseInt(req.params.id)]);
  res.json({ ok: true });
});

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN: Keywords CRUD
// ─────────────────────────────────────────────────────────────────────────────

router.get("/admin/keywords", requireAuth, requireAdmin, async (_req, res) => {
  const { rows } = await pool.query("SELECT * FROM content_keywords ORDER BY category, keyword ASC");
  res.json(rows);
});

router.post("/admin/keywords", requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const { keyword, category, volume, competition, platform, tips } = req.body;
  if (!keyword || !category) { res.status(400).json({ message: "Thiếu dữ liệu" }); return; }
  const { rows } = await pool.query(
    "INSERT INTO content_keywords (keyword, category, volume, competition, platform, tips) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *",
    [keyword, category, volume ?? "medium", competition ?? "medium", platform ?? "shopee", tips ?? null]
  );
  res.status(201).json(rows[0]);
});

router.put("/admin/keywords/:id", requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const { keyword, category, volume, competition, platform, tips, isActive } = req.body;
  const { rows } = await pool.query(
    "UPDATE content_keywords SET keyword=$1,category=$2,volume=$3,competition=$4,platform=$5,tips=$6,is_active=$7 WHERE id=$8 RETURNING *",
    [keyword, category, volume ?? "medium", competition ?? "medium", platform ?? "shopee", tips ?? null, isActive ?? true, parseInt(req.params.id)]
  );
  if (!rows.length) { res.status(404).json({ message: "Không tìm thấy" }); return; }
  res.json(rows[0]);
});

router.delete("/admin/keywords/:id", requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  await pool.query("DELETE FROM content_keywords WHERE id = $1", [parseInt(req.params.id)]);
  res.json({ ok: true });
});

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN: Events CRUD
// ─────────────────────────────────────────────────────────────────────────────

router.get("/admin/events", requireAuth, requireAdmin, async (_req, res) => {
  const { rows } = await pool.query("SELECT * FROM content_events ORDER BY event_date ASC");
  res.json(rows);
});

router.post("/admin/events", requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const { title, description, eventDate, eventType, platforms, contentIdeas } = req.body;
  if (!title || !eventDate) { res.status(400).json({ message: "Thiếu tiêu đề hoặc ngày" }); return; }
  const { rows } = await pool.query(
    "INSERT INTO content_events (title, description, event_date, event_type, platforms, content_ideas) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *",
    [title, description ?? null, eventDate, eventType ?? "promotion", platforms ?? [], JSON.stringify(contentIdeas ?? [])]
  );
  res.status(201).json(rows[0]);
});

router.put("/admin/events/:id", requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const { title, description, eventDate, eventType, platforms, contentIdeas, isActive } = req.body;
  const { rows } = await pool.query(
    "UPDATE content_events SET title=$1,description=$2,event_date=$3,event_type=$4,platforms=$5,content_ideas=$6,is_active=$7 WHERE id=$8 RETURNING *",
    [title, description ?? null, eventDate, eventType ?? "promotion", platforms ?? [], JSON.stringify(contentIdeas ?? []), isActive ?? true, parseInt(req.params.id)]
  );
  if (!rows.length) { res.status(404).json({ message: "Không tìm thấy" }); return; }
  res.json(rows[0]);
});

router.delete("/admin/events/:id", requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  await pool.query("DELETE FROM content_events WHERE id = $1", [parseInt(req.params.id)]);
  res.json({ ok: true });
});

export default router;
