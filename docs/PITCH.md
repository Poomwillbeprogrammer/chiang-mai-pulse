# Painaidee_CNX — Pitch Deck, Unit Economics & 3-Minute Demo Runbook

> **Domain Language**: ใช้คำว่า **Explorer**, **Host**, **Pulse** *(UI: **พิกัดลับ**)*, **Pass**, **Environment Snapshot**, **Trip**, **Admin**, และ **Subscription** ให้ตรงกันทั้งบนสไลด์และระหว่างเดโม

---

## 1. 8-Slide Pitch Deck Outline

| Slide | หัวข้อ | ประเด็นหลัก & สิ่งที่โชว์ | กรรมการที่ตอบโจทย์ |
| :---: | :--- | :--- | :--- |
| **1** | **The Problem** | ร้านคราฟต์ แกลเลอรี และเวิร์กชอปดีๆ ในเชียงใหม่ (บ้านข้างวัด, ช้างม่อย, สันติธรรม, วัดเกต) มีคนเดินเข้าน้อย เพราะคนในพื้นที่ไม่รู้ว่า *ตอนนี้* มีอะไรเกิดขึ้นใกล้ตัว และไม่อยากโหลดแอปใหม่ | Normal People, Investor |
| **2** | **Why Now in Chiang Mai** | เชียงใหม่มีกิจกรรมท้องถิ่นหนาแน่นแต่กระจัดกระจาย และค่าฝุ่น **PM2.5** เปลี่ยนรายชั่วโมง การแนะนำสถานที่ต้องปรับตัวตามคุณภาพอากาศจริง | AI Tech, Twist A |
| **3** | **Solution: Zero-App LINE OA** | เปิด **LINE OA** ที่มีอยู่แล้วในมือถือ → กดแชร์โลเคชัน 1 ครั้ง → ได้ **พิกัดลับ (Pulse)** ใกล้ตัวพร้อม **Pass** ส่วนลด/สิทธิพิเศษใน 30 วินาที ไม่ต้องโหลดแอป | Normal People, Twist B |
| **4** | **Live 3-Minute Demo** | เดโมสด: LINE OA (Location → Flex Carousel → Claim Pass) → พอร์ทัลร้านค้า `/host` (Redeem + Replay Block + Anti-Scam Gate) → แดชบอร์ดเรียลไทม์ `/dashboard` | All 4 Judges |
| **5** | **Context-Aware AI Matcher** | ไม่ใช่แค่แชทบอต: รวมพิกัดใน RAM + คีย์เวิร์ดอารมณ์ + **Environment Snapshot (Open-Meteo PM2.5)** + **Traffic & Crowd Density** คัด Top 6 แล้วให้ **Groq Free Tier / Gemini 2.5 Flash-Lite** จัดอันดับ Top 3 หรือจัดทริปพร้อมเวลาเดินทางและเหตุผลภาษาไทย (มี Deterministic Fallback) | AI Tech Business |
| **6** | **Cyber & PDPA Trust Layer** | **Zero Location Retention**: ใช้ GPS คำนวณระยะทางใน RAM แล้วลบทิ้งทันที (`gps_persisted = false`), Zero-login สำหรับ Explorer + **HMAC-SHA256 Signed `HttpOnly` Cookie Auth (`painaidee_session`)** สำหรับ Host/Admin, ตรวจ `x-line-signature`, **Verified Host Gate (`403`)**, **Chiang Mai Geo-Fence & Anti-Scam Filter (`400`)**, **Subscription Quota Gate (`402`)**, และ **HMAC-SHA256 Single-Use Pass (`409` กันใช้ซ้ำ)** | Cyber Judge |
| **7** | **B2B2C Business Model & ≤ 100 THB/mo** | Explorers ใช้ฟรี; **Hosts** เลือก **Subscription** (`Free` 0 THB / `Pro` 299 THB / `City Partner` 999 THB) พร้อมวัด **Verified Footfall (Pass Redeemed)** ต้นทุนระบบสำหรับ 100 Explorers อยู่ที่ **0 THB/เดือน (`0 THB/Explorer`)** เมื่อใช้ **Groq Free Tier (`llama-3.1-8b-instant`)** หรือ ~14.5 THB/เดือนเมื่อใช้ Gemini Flash-Lite fallback | Tech Business / Investor, Twist C |
| **8** | **Roadmap & Ask** | Phase 1: นิมมาน-คูเมือง-ช้างม่อย-วัดเกต-สุเทพ-แม่ริม (20 Hosts / 26 Pulses พร้อมใช้งาน) → Phase 2: เทศกาล/ฤดูฝุ่น & API สำหรับ ททท./เทศบาลเชียงใหม่ → ขยายสู่หัวเมืองท่องเที่ยวไทย | Investor |

---

## 2. 3-Minute (180s) Live Demo Runbook

| เวลา | ช่วง | สิ่งที่ทำบนหน้าจอ | Backup (หากเน็ต/Wi-Fi เวทีสะดุด) | กรรมการ |
| :--- | :--- | :--- | :--- | :--- |
| **0:00–0:30** | **Hook & Zero-App Entry** | เล่า pain point เชียงใหม่ + เปิดหน้า `/` (`Lanna Field Guide`) ชี้ให้เห็นค่า **PM2.5 สด** และเปิด LINE OA (ย้ำว่าไม่ต้องโหลดแอป) | โชว์หน้า `/` ที่มี Instant Pass Desk พร้อมรันจริง | Normal People, Twist B |
| **0:30–1:15** | **Explorer Discovery & Pass** | ใน LINE OA กด **“แชร์โลเคชันใกล้ตัว”** → ได้ Flex Carousel 3 การ์ดที่มีป้าย PM2.5 + ระยะทาง + เหตุผลจาก AI → กด **“รับ Pass ฟรี”** → ได้รหัส Pass HMAC 12 หลักทันที | กดปุ่ม **“ออกรหัส Pass ทดสอบ”** ที่ Instant Pass Desk บนหน้า `/` เพื่อรับรหัส 12 หลักจริง | AI Tech, Twist A, Normal People |
| **1:15–2:00** | **Host Footfall, Subscription & Cyber Gates** | ล็อกอินที่ `/login` → เปิด `/host` → กรอกรหัส Pass 12 หลัก → กดตรวจ → ขึ้น **`VERIFIED & REDEEMED`** (นับ Footfall จริง)<br>→ กดตรวจรหัสเดิมซ้ำ → ขึ้น **`409 REJECTED`** (กันใช้ซ้ำ)<br>→ โชว์ **Subscription Quota Gate (`402`)** บนแผน `Free` → อัปเกรดเป็น `Pro` ทันที → ทดสอบ **Anti-Scam / Geo-Fence (`400`)** | — | Cyber, Tech Business |
| **2:00–2:40** | **Live Smart City Dashboard** | เปิด `/dashboard` → ชี้ KPI `Passes Redeemed`, แผนที่ Leaflet 2 โหมด (**PM2.5** / **ความหนาแน่น `โล่ง`·`คึกคัก`·`หนาแน่น`**), **Cost Meter: `0 / 100 THB per month` (`0 THB / Explorer` ด้วย Groq Free Tier; fallback Gemini `~14.5 THB`)**, และในสิทธิ์ Admin ชี้ **`GPS Rows Stored in DB: 0`** พร้อมตาราง `telemetry_events` และ **Host Verification Queue** | — | Cyber, Tech Business, Twist C |
| **2:40–3:00** | **B2B2C Close** | สรุป Unit Economics: ต้นทุน **0 THB/Explorer/เดือน** (Groq Free Tier), Host เลือก **Subscription** (`Free` 0 / `Pro` 299 / `City Partner` 999 THB) พร้อมวัดคนเดินเข้าร้านจริง 100% | — | Tech Business / Investor |

---

## 3. B2B2C Unit Economics & Twist C Cost Breakdown (100 Explorers / Month)

| รายการ | ระดับใช้งาน (100 Explorers / เดือน) | ต้นทุน/เดือน | หมายเหตุทางสถาปัตยกรรม |
| :--- | :--- | :---: | :--- |
| **LINE Reply API** | ตอบทุกการค้นหาและออก Pass | **0 THB** | Reply API ฟรีและไม่จำกัดจำนวน (ไม่ใช้ Push API) |
| **Vercel + Supabase** | Free Tier Hosting & PostgreSQL | **0 THB** | Serverless monorepo + fallback in-memory |
| **Open-Meteo PM2.5 & OSM Overpass** | 7 ย่านหลักเชียงใหม่ (`15-min cache`) | **0 THB** | Public API ฟรี |
| **TomTom Traffic Flow** | 7 ย่านหลักเชียงใหม่ (`20-min cache`) | **0 THB** | Optional `TOMTOM_API_KEY` + Peak-Hour Baseline fallback |
| **Groq Free Tier (`llama-3.1-8b-instant`)** | Primary AI Matcher & Intent Parser | **0 THB** | Primary เมื่อตั้งค่า `GROQ_API_KEY` (fallback: Gemini 2.5 Flash-Lite ~14.5 THB/mo → Deterministic) |
| **รวมทั้งหมด** | **100 Explorers / เดือน** | **0 THB** *(fallback ~14.5 THB)* | **0 THB/Explorer/เดือน** (ต่ำกว่าเพดาน 100 THB อย่างขาดลอย) |

**โมเดลรายได้ (B2B2C)**:
- **Explorers**: ฟรี 100% ไม่ต้องล็อกอิน ผ่าน LINE OA และหน้าเว็บ `/`
- **Verified Hosts (Subscription Tiers)**: `Free` (0 THB: 1 Pulse / สูงสุด 20 Passes), `Pro` (299 THB/เดือน: 5 Pulses / 100 Passes + `Featured` & +2 ethical AI boost), `City Partner` (999 THB/เดือน: ไม่จำกัด Pulses / 500 Passes +3 ethical AI boost โดยไม่แซงความปลอดภัยด้าน PM2.5)

---

## 4. 4-Judge Hard-Question Q&A Cheat Sheet

1. **Cyber Judge**: *"มั่นใจได้อย่างไรว่าไม่แอบเก็บ GPS ผู้ใช้ และกันคนปั๊มคูปองอย่างไร?"*
   - พิกัด `latitude`/`longitude` ใช้คำนวณระยะ Haversine ใน RAM แล้วคืนค่าเฉพาะผลอันดับ (`distanceKm`) ไม่มีการส่งลงฐานข้อมูลหรือ log ตาราง `passes` และ `telemetry_events` ไม่มีคอลัมน์ GPS และมี constraint `gps_persisted = false` ส่วน Host/Admin ป้องกันด้วย HMAC-SHA256 Signed `HttpOnly` Cookie (`painaidee_session`) + IDOR lock และ Pass ใช้ HMAC-SHA256 หมดอายุใน 4 ชม. จำกัด 5 ครั้ง/ชม./`explorerHash` (Rate Limit `429`) และเช็ก `redeemedAt` แบบใช้ครั้งเดียว (`409`)
2. **AI Tech Business Judge**: *"ทำไมต้องใช้ AI แค่ระยะทางกับ PM2.5 ใช้ `if/else` ก็ได้ไหม และถ้า API ล่มทำอย่างไร?"*
   - ใช้ Hybrid: **Deterministic Pre-Filter (0 THB)** คัดระยะทาง + per-district PM2.5 + Traffic/Crowd (`โล่ง`/`คึกคัก`/`หนาแน่น`) + คีย์เวิร์ดเหลือ Top 6 ก่อน เพื่อลด token และกัน hallucination จากนั้นให้ **Groq Free Tier (`llama-3.1-8b-instant`, 0 THB)** เป็นหลัก (พร้อม fallback ไปยัง **Gemini 2.5 Flash-Lite** และ **Deterministic Fallback**) สร้างเหตุผลภาษาไทย 1 ประโยคและจัดทริปอัตโนมัติ ทำให้บอตไม่ล่ม 100%
3. **Tech Business / Investor Judge**: *"ถ้าผู้ใช้เพิ่มจาก 100 เป็น 10,000 คน ต้นทุนจะระเบิดไหม?"*
   - ไม่ระเบิด เพราะ LINE **Reply API** ฟรีไม่จำกัดไม่ว่าจะกี่หมื่นคน, Open-Meteo (15 นาที) และ TomTom Traffic (20 นาที) ถูก cache ต่อ instance (ไม่โตตามจำนวนผู้ใช้), และ Groq Free Tier = 0 THB (แม้สลับใช้ Gemini Flash-Lite ก็อยู่ที่ ~0.15 THB/Explorer/เดือน ≈ 1,500 THB/เดือน สำหรับ 10,000 คน ซึ่งครอบคลุมได้ทันทีจากเพียง 5–6 `Pro` Hosts หรือ 2 `City Partner` Hosts)
4. **Normal People Judge**: *"คนทั่วไปที่ไม่ถนัดเทคโนโลยีต้องทำอะไรบ้าง?"*
   - เปิด LINE ที่ใช้อยู่แล้วทุกวัน กดปุ่ม Quick Reply **“แชร์โลเคชันใกล้ตัว”** หรือพิมพ์ภาษาไทยธรรมชาติ เช่น `"อยากไปร้านกาแฟ"` / `"จัดทริป 4 ชม."` ก็เห็น 3 กิจกรรมแนะนำพร้อมกดรับ Pass ได้ใน 30 วินาที ไม่ต้องสมัครสมาชิก ไม่ต้องจำรหัสผ่าน ไม่ต้องโหลดแอป

---

## 5. Pre-Flight Deploy & LINE Webhook Checklist

1. **Deploy บน Vercel**:
   - เชื่อม repo `Poomwillbeprogrammer/chiang-mai-pulse` (`main`)
   - ใส่ Environment Variables ใน Vercel ให้ครบตาม `.env.local`:
     - `LINE_CHANNEL_SECRET`
     - `LINE_CHANNEL_ACCESS_TOKEN`
     - `GROQ_API_KEY` *(Primary AI — 0 THB)*
     - `PASS_HMAC_SECRET`
     - *(Optional)* `GEMINI_API_KEY`, `TOMTOM_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
2. **ตั้งค่า LINE Developers Console (`Messaging API`)**:
   - ตั้ง **Webhook URL**: `https://<your-vercel-domain>/api/line/webhook`
   - เปิด **Use webhook** → กด **Verify** (ต้องได้ `200 OK`)
   - ปิด **Auto-reply messages** ในหน้า LINE Official Account features เพื่อไม่ให้ข้อความอัตโนมัติตีกับบอต
