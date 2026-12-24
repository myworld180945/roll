# Chiang Rai Stock Count
เว็บนับสต็อกภาษาไทย ใช้ Vercel Functions และ Supabase Postgres

## การใช้งาน
เข้าสู่ระบบด้วยรหัสผ่านของเจ้าหน้าที่ สร้างรอบนับ ระบุชื่อผู้ตรวจนับ กรอกยอดจริงและกดบันทึกทีละรายการ เมื่อครบทุกสินค้าจึงปิดรอบได้ รอบที่ปิดแล้วอ่านอย่างเดียว ส่งออก CSV ได้

## การตั้งค่า
1. สร้าง Supabase project และรัน sql/001_schema.sql ใน SQL Editor
2. สุ่ม DB_ACCESS_TOKEN อย่างน้อย 32 bytes และบันทึก SHA-256 แบบ hex ลง inventory_private.settings (singleton=true, token_hash=hash) ด้วยสิทธิ postgres
3. นำเข้าสินค้าใน inventory_private.products โดยใช้ code, name, unit, system_qty ผ่าน SQL Editor ห้ามเก็บข้อมูลสต็อกจริงใน repository สาธารณะ
4. ตั้งค่า Vercel project root เป็น stock-app หากใช้ monorepo และตั้ง environment variables SUPABASE_URL, SUPABASE_KEY (publishable key), DB_ACCESS_TOKEN, APP_PASSWORD และ SESSION_SECRET (สุ่มอย่างน้อย 32 bytes)
5. Deploy และทดสอบเข้าสู่ระบบผ่าน HTTPS

ระบบใช้รหัสผ่านร่วมสำหรับเจ้าหน้าที่ ชื่อผู้นับกรอกเอง จึงไม่มีการยืนยันตัวตนรายบุคคล ยอดระบบของรอบใหม่มาจากตาราง products และไม่เปลี่ยนอัตโนมัติเมื่อปิดรอบ ให้ผู้ดูแลอัปเดตยอดจากระบบหลักก่อนเริ่มรอบใหม่

## ทดสอบ
รัน npm test ในโฟลเดอร์ stock-app

รัน sql/002_catalog.sql เพิ่มเติมเพื่อเปิดใช้การนำเข้า CSV ในหน้าเว็บ
ไฟล์ CSV ใช้ UTF-8 และหัวคอลัมน์ code,name,unit,system ตามลำดับ การนำเข้าจะปรับยอดของรหัสเดิมและเพิ่มรหัสใหม่ โดยไม่แก้รอบนับที่สร้างแล้ว
