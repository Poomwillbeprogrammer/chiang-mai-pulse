---
target: หน้า Dashboard Realtime
total_score: 21
max_score: 40
na_heuristics: 
p0_count: 1
p1_count: 2
target_identity: "file:C:\\Users\\poomw\\Documents\\Hack on the Rock\\chiang-mai-pulse\\src\\app\\dashboard\\page.tsx"
target_fingerprint: "sha256:123bde33dd643790b6498bc6e14d611e6766a29f1f5ab648df09c14209d3712c"
target_path: "C:\\Users\\poomw\\Documents\\Hack on the Rock\\chiang-mai-pulse\\src\\app\\dashboard\\page.tsx"
timestamp: 2026-11-28T15-40-36Z
slug: src-app-dashboard-page-tsx
---
Method: dual-agent (A: c864c9fa · B: d4281618)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | มี timestamp อัปเดตทุก 5 วินาที แต่ไม่มีตัวบ่งชี้ว่าโหมดจำลองฝุ่นสูงกำลังทำงานอยู่เมื่อเลื่อนจอลงมา |
| 2 | Match System / Real World | 2 | มีศัพท์เทคนิค/Dev jargon ปนในหน้าทำงานจริง (`Twist C`, `HMAC-SHA256 Single-Use`, `GPS Rows Stored: false`, `RAM-Only Lookups`) |
| 3 | User Control and Freedom | 3 | สลับโหมดแผนที่ได้ทันที แต่การกด `ระงับสิทธิ์` Host ไม่มี confirm/undo |
| 4 | Consistency and Standards | 2 | ผสมไทย-อังกฤษในหัวข้อ (`Admin Host Verification Queue`, `รอรับรอง (Requested)`) และใช้สี/ขนาดตัวอักษรนอก `DESIGN.md` บางจุด |
| 5 | Error Prevention | 2 | `ระงับสิทธิ์` ยิง PATCH ทันทีโดยไม่ถามยืนยัน |
| 6 | Recognition Rather Than Recall | 2 | แสดงข้อมูลย่านซ้ำซ้อนทั้งบนชิปและบนแผนที่ แต่จุดบนแผนที่ต้องกดถึงจะรู้ชื่อ |
| 7 | Flexibility and Efficiency | 2 | เรียงคิวรออนุมัติไว้บนสุดแล้ว แต่ยังค้นหา/กรองในตาราง Host ไม่ได้ |
| 8 | Aesthetic and Minimalist Design | 1 | **จุดอ่อนหลัก:** ข้อมูลซ้ำซ้อนหลายจุด (ข้อมูลย่าน 3 รอบ, คอลัมน์ `GPS: false` ซ้ำ 6 แถว, สถานะ Verified Host กระจาย 4 จุด, คำอธิบายซ้ำหัวข้อ) |
| 9 | Error Recovery | 2 | `fetchMetrics` ละเลย error ของ sub-API รายตัวแบบเงียบๆ เมื่อมีบาง endpoint ล้มเหลว |
| 10 | Help and Documentation | 2 | คำอธิบายย่อยยาวเกินจำเป็นและเน้นอธิบายสถาปัตยกรรมแทนคำแนะนำการใช้งาน |
| **Total** | | **21/40** | **Acceptable (ควรลดความซ้ำซ้อนและจัดลำดับความสำคัญ)** |

## Design Specificity Verdict

- **LLM Assessment:** ออกแบบมาเพื่อ Painaidee_CNX ชัดเจน (โทนหินอุ่น-ดินเผา-หยก, แผนที่ PM2.5 + ฝุ่น + Traffic, Cost Meter, PDPA Zero-GPS) แต่หน้าจอถูกอัดแน่นไปด้วยข้อความอธิบายสไตล์ Pitch Deck จนเกิดความซ้ำซ้อนของข้อมูลหลายชั้น
- **Deterministic Scan (`impeccable detect`):** พบ **11 advisory findings** (0 errors): `design-system-font-size` 9 จุด (เช่น `0.74rem`, `0.84rem`, `11px`/`12px` ใน popup) และ `design-system-color` 2 จุด (`#475569`, `#b45309` ใน `ChiangMaiPmMap.tsx` นอก `DESIGN.md`)
- **Browser Check:** ข้ามการตรวจบนเบราว์เซอร์จริงเนื่องจากไม่ได้เปิด dev server บนพอร์ต 3000

## Priority Issues

1. **[P0] ข้อมูลรายย่านบนแผนที่ซ้ำซ้อน 3 ชั้น (`ChiangMaiPmMap.tsx`)** — แสดงทั้งแถบชิปด้านบน, วงกลม+Tooltip บนแผนที่, และซ้ำเกณฑ์สีในปุ่มโหมดกับ Legend
2. **[P1] ตาราง PDPA Audit Log แสดงค่าคงที่ซ้ำ 6 แถว (`dashboard/page.tsx`)** — หัวข้อมี `GPS Rows Stored: 0` แล้ว แต่คอลัมน์ `GPS` ยังแสดง pill `false` ซ้ำทุกแถว และข้อความ Admin-only ก็ซ้ำ 2 ย่อหน้า
3. **[P1] ข้อมูล Verified Host กระจาย 4 จุด (`dashboard/page.tsx`)** — โผล่ทั้งใน KPI 1, KPI 4, กล่อง Admin Gate, และหัวตาราง Host Queue
4. **[P2] คำโปรยและหัวข้อซ้ำกันเอง + Cost Meter ยาวเกินความจำเป็น (`dashboard/page.tsx`)** — `<p className="lead">` ไล่ชื่อทุกการ์ดด้านล่างซ้ำ และตาราง Cost Meter แสดงแถว `0 THB` เต็มพื้นที่
5. **[P2] ปุ่ม `ระงับสิทธิ์` ไม่มี Confirm + ศัพท์ Dev Jargon และ Token Drift (`dashboard/page.tsx`, `ChiangMaiPmMap.tsx`)** — ควรเปลี่ยนศัพท์ให้เป็นภาษาคนใช้งานจริง, เพิ่ม confirm ก่อนระงับสิทธิ์, และปรับสี/ขนาดตัวอักษรให้ตรง `DESIGN.md`
