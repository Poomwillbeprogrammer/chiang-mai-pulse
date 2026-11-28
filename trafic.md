# Traffic & Crowd Density Feature Spec (`trafic.md`)

> **เป้าหมาย:** เพิ่มระบบคำนวณ **ความหนาแน่น/ความแออัดของย่านและสถานที่ (Hybrid Crowd Density)** และ **เวลาเดินทางจริง (Real-time Travel Time)** โดยใช้ **TomTom Traffic API (Free Tier)** ร่วมกับข้อมูลพื้นฐานที่มีอยู่แล้วในระบบ ภายใต้เงื่อนไข **งบประมาณ 0 บาท (≤ 100 THB/mo)** และ **PDPA Zero-GPS**

---

## 1. สถาปัตยกรรมและแนวคิดหลัก (Hybrid Model)

เนื่องจากแพลตฟอร์มอยู่ในช่วงเริ่มต้นที่จำนวนผู้ใช้งานในแอปยังไม่สูง การนับเฉพาะยอด Pass อาจทำให้ทุกสถานที่ดู "โล่ง" เกินจริง จึงใช้โมเดลผสมผสาน 3 สัญญาณ:

1. **TomTom Traffic Flow API (50%):** วัดความเร็วรถปัจจุบันเทียบกับถนนโล่ง (`currentSpeed / freeFlowSpeed`) รอบ 7 ย่านหลักของเชียงใหม่ (`นิมมาน`, `คูเมือง`, `สันติธรรม`, `ช้างม่อย`, `วัดเกต`, `สุเทพ`, `แม่ริม`)
   - **Free Tier:** 2,500 requests/วัน
   - **Caching:** Cache 15–30 นาทีต่อย่าน (รูปแบบเดียวกับ Open-Meteo ใน `src/lib/environment.ts`)
2. **Baseline ความนิยม + Peak Hour (30%):** ใช้ `googleReviewCount` ที่อยู่ใน `Pulse` ร่วมกับวัน/เวลา (เช่น ศุกร์–อาทิตย์, ช่วงเย็นตลาด, ช่วงบ่ายคาเฟ่) เพื่อแก้จุดอ่อนกรณีถนนคนเดินที่รถไม่ติดแต่คนเดินแน่น
3. **App Pass Activity (20%):** นับยอด `claimedPasses / maxPasses` และ `pass_redeemed` ล่าสุดในระบบ (และรองรับปุ่ม Manual Crowd Toggle สำหรับ Host ในอนาคต)

### ระดับความหนาแน่น (Crowd Level)
- `low` (🟢 โล่ง / น่าจะคนน้อย): `< 35%`
- `moderate` (🟡 คึกคัก / ปานกลาง): `35% – 70%`
- `high` (🔴 แน่น / ย่านวุ่นวาย): `> 70%`

> **UX & Honesty Rule:** แสดงป้ายกำกับเป็น "บรรยากาศย่าน / คาดการณ์ความหนาแน่น" เพื่อความโปร่งใสกับผู้ใช้

---

## 2. การเชื่อมกับระบบจัดทริป (`จัดทริปอัตโนมัติ`)

ต่อยอดจาก `planLineTrip` ใน `src/lib/ai-matcher.ts`:
- คำนวณ **เวลาเดินทางจริง (นาที)** ระหว่างจุดแวะพักแต่ละจุด (Stop 1 → Stop 2 → Stop 3):
  - **โหมดประหยัดโควตา:** คำนวณจาก `distanceKm * 1.35` หารด้วย `currentSpeed` ของย่านที่ได้จาก Traffic Cache
  - **โหมดแม่นยำ (Optional):** เรียก **TomTom Routing API** (`calculateRoute` พร้อม `traffic=true`) เฉพาะตอนกดจัดทริป (1–2 requests/ทริป)
- หักเวลาเดินทางออกจากงบเวลาทริป (เช่น ทริป 4 ชม. จะแสดงเวลาเดินทางรวม vs เวลาเที่ยวจริง) และลดคะแนนจุดที่ `crowdLevel === "high"` เพื่อช่วยกระจายคนไปยังโซนที่ยังโล่ง
- **Fallback:** หากไม่มี `TOMTOM_API_KEY` หรือ API ตอบช้ากว่า 2.5 วินาที ให้สลับมาใช้การคำนวณจากระยะทาง + Peak Hour อัตโนมัติ

---

## 3. แผนแตก Task สำหรับพัฒนา

### Task 1: Data Types & Environment Config
- [ ] เพิ่ม `CrowdLevel` (`"low" | "moderate" | "high"`), `DistrictTraffic`, และฟิลด์ `crowdLevel` / `estimatedTravelMinutes` ใน `src/types/domain.ts`
- [ ] เพิ่ม `TOMTOM_API_KEY` (optional) ใน `.env.local.example` / `README.md`

### Task 2: Traffic Flow & Hybrid Crowd Service (`src/lib/traffic.ts`)
- [ ] สร้าง `getChiangMaiTraffic()` ดึง TomTom Traffic Flow API สำหรับ 7 ย่านหลักพร้อม In-memory Cache 15–30 นาที และ Timeout 2.5s
- [ ] สร้างฟังก์ชัน `computeHybridCrowdScore(pulse, traffic, passes)` ที่รวม Traffic + Peak Hour + `googleReviewCount` + Pass Activity
- [ ] สร้างฟังก์ชันคำนวณเวลาเดินทาง `estimateTravelMinutes(from, to, traffic)` (รองรับทั้งโหมดคำนวณจาก Flow Cache และ TomTom Routing API + Deterministic Fallback)

### Task 3: Live Dashboard Map Crowd Layer (`src/app/dashboard/page.tsx`, `src/components/ChiangMaiPmMap.tsx`)
- [ ] เพิ่มปุ่มสลับ Layer บนแผนที่ Leaflet: **โหมด PM2.5** / **โหมดความแออัด (Crowd Density)**
- [ ] แสดงวงกลมระดับย่าน (`L.circle`) ตามสีความหนาแน่น (`#0d7a5f` / `#b45309` / `#c84b31`) พร้อม Tooltip แสดงความเร็วรถเฉลี่ยและระดับความคึกคัก
- [ ] อัปเดต Popup ของหมุด `Pulse` ให้แสดงสถานะความหนาแน่นปัจจุบัน

### Task 4: Trip Planner & UI Integration (`src/lib/ai-matcher.ts`, `src/lib/line-flex.ts`, `src/components/ExplorerLedger.tsx`)
- [ ] อัปเดต `planLineTrip` ให้คำนวณ `travelMinutes` ระหว่างจุดแวะ และปรับคะแนนเพื่อเลี่ยงจุดที่แออัด
- [ ] แสดงข้อมูลเวลาเดินทางรวม + ป้ายความหนาแน่นในการ์ด LINE Flex (`buildTripCarouselFlex` / `buildPulseCarouselFlex`)
- [ ] แสดงป้ายความหนาแน่นและเวลาเดินทางโดยประมาณบนหน้าเว็บ Explorer Showcase (`/`)
