// English dictionary. Keys are the Thai source strings (see i18n/index.js).
// Placeholders {0}, {1}… (and named ones) must match the key.
export default {
  'ชั้น {0}': 'Floor {0}', // i18n-ignore (free-text floor labels like ‘ชั้น 2’)
  ' ({0} คะแนน)': ' ({0} pts)', // i18n-ignore
  ' (ช่วงสอบ)': ' (exam period)', // i18n-ignore
  ' (ต้องเปิดตำแหน่ง)': ' (location needed)', // i18n-ignore
  ' {0} ชั่วโมง': ' {0} h', // i18n-ignore
  ' {0} นาที': ' {0} min', // i18n-ignore
  ' · {0} คน': ' · {0} {0|person|people}', // i18n-ignore
  ' · มีการจอง {0} รายการ': ' · {0} {0|booking|bookings}', // i18n-ignore
  ' · มีปลั๊ก': ' · has outlet', // i18n-ignore
  ' · ยกเลิกการจอง {0} รายการ': ' · cancel {0} {0|booking|bookings}', // i18n-ignore
  ' · ยกเลิกก่อนเริ่ม {0} นาทีไม่เสียคะแนน': ' · free to cancel up to {0} min before start', // i18n-ignore
  ' · ระบบหัก {0} {1} คะแนนแล้ว การยืนยันไม่เปลี่ยนคะแนน': ' · {0} {1} {1|point|points} already deducted; confirming does not change the score', // i18n-ignore
  ' · ริมหน้าต่าง': ' · by the window', // i18n-ignore
  ' · ล่าสุด {0} น.': ' · last {0}', // i18n-ignore
  ' · วันที่เลือกจองไว้แล้ว {0} ชั่วโมง': ' · {0} h already booked on this date', // i18n-ignore
  ' · เก็บ {0} พื้นที่ที่มีประวัติการจองไว้ในระบบ': ' · {0} {0|area|areas} with booking history kept on record', // i18n-ignore
  ' · เปิดอยู่': ' · open now', // i18n-ignore
  ' · ใกล้ปิด': ' · closing soon', // i18n-ignore
  ' · ใกล้ปิด {0}': ' · closing soon {0}', // i18n-ignore
  ' · ใช้อยู่': ' · in use', // i18n-ignore
  ' และดูคะแนนเครดิต': ' and see your credit score', // i18n-ignore
  '(คุณ)': '(you)', // i18n-ignore
  '+{0} ชม.': '+{0} h', // i18n-ignore
  '/{0} ที่นั่ง': '/{0} {0|seat|seats}', // i18n-ignore
  '0 = ไม่จำกัด · ผู้ดูแลระบบไม่ถูกจำกัด': '0 = no limit · admins are not limited', // i18n-ignore
  '0 หรือ 1 = ไม่กำหนด · ใช้กับห้องที่ไม่ได้ตั้งค่าเอง และไม่เกินความจุห้อง': '0 or 1 = none · applies to rooms without their own minimum, never above room capacity', // i18n-ignore
  '0 หรือ 1 = ไม่กำหนดขั้นต่ำ จองแล้วยืนยันทันที · มากกว่านั้นต้องให้เพื่อนสแกน QR เข้าร่วม · เว้นว่าง = ใช้ค่าเริ่มต้นในหน้านโยบาย (ตอนนี้ {0} คน)': '0 or 1 = no minimum, confirmed on booking · more needs friends to scan the QR · blank = the default in Policies (now {0} {0|person|people})', // i18n-ignore
  '11:30–13:30 และ 17:00–19:00': '11:30–13:30 and 17:00–19:00', // i18n-ignore
  '24 ชม.': '24 h', // i18n-ignore
  '30 วัน': '30 days', // i18n-ignore
  '7 วัน': '7 days', // i18n-ignore
  'Break ช่วงมื้ออาหาร': 'Meal-time Break', // i18n-ignore
  'Break ช่วงมื้ออาหารต้องไม่สั้นกว่า Break ปกติ': 'Meal-time Break can\'t be shorter than a regular Break', // i18n-ignore
  'Hybrid / ผสม': 'Hybrid', // i18n-ignore
  'Hybrid / ผสม (HYBRID)': 'Hybrid (HYBRID)', // i18n-ignore
  'JPG, PNG, WebP หรือ HEIC · ย่อขนาดอัตโนมัติ': 'JPG, PNG, WebP or HEIC · resized automatically', // i18n-ignore
  'No-show {0} · ยกเลิกภายใน {1} นาทีก่อนเริ่ม {2} · ใช้ครบและเช็กอิน +{3}': 'No-show {0} · cancel within {1} min of start {2} · completed after check-in +{3}', // i18n-ignore
  'No-show และพักเกินเวลา': 'No-shows and Break overruns', // i18n-ignore
  'QR นี้ไม่ใช่ QR เช็กอินของ seat.kmutt': 'This QR isn\'t a seat.kmutt check-in QR', // i18n-ignore
  'QR นี้ไม่ใช่ที่นั่งหรือบัตรผ่านของรายการนี้': 'This QR isn\'t the seat or pass for this booking', // i18n-ignore
  'QR นี้ไม่ใช่รหัสของ Seatsense': 'This QR isn\'t a Seatsense code', // i18n-ignore
  'QR เช็กอิน': 'Check-in QR', // i18n-ignore
  'QR เช็กอิน {0}': 'Check-in QR {0}', // i18n-ignore
  'Seatsense · พื้นที่อ่านหนังสือและทำงาน KMUTT บางมด': 'Seatsense · study and work spaces, KMUTT Bang Mod', // i18n-ignore
  'Walk-in / นั่งอิสระ': 'Walk-in / free seating', // i18n-ignore
  'Walk-in / นั่งอิสระ (FREE_SEATING)': 'Walk-in / free seating (FREE_SEATING)', // i18n-ignore
  'Walk-in · ยังไม่กำหนดความจุ (ยังไม่เปิดให้จอง)': 'Walk-in · no capacity set (not bookable yet)', // i18n-ignore
  'Walk-in · รับได้ {0} คน · ไม่มีหมายเลขที่นั่ง': 'Walk-in · holds {0} {0|person|people} · no seat numbers', // i18n-ignore
  'Walk-in · ว่าง {0} จาก {1} ที่ · ไม่ต้องเลือกที่นั่ง': 'Walk-in · {0} of {1} {1|place|places} free · no seat to pick', // i18n-ignore
  'Walk-in · ไม่ต้องเลือกที่นั่ง': 'Walk-in · no seat to pick', // i18n-ignore
  'Walk-in: จองแบบรายบุคคล ไม่ต้องเลือกที่นั่ง รับได้ตามความจุของพื้นที่หรือโซน': 'Walk-in: book for yourself without picking a seat, up to the area\'s or zone\'s capacity', // i18n-ignore
  'Wi-Fi ความเร็วสูง': 'High-speed Wi-Fi', // i18n-ignore
  '{0} {1} นาที': '{0} {1} min', // i18n-ignore
  '{0} {1} อาคาร': '{0} {1} {1|building|buildings}', // i18n-ignore
  '{0} {1} อาคารแล้ว{2}': '{0} {1} {1|building|buildings}{2}', // i18n-ignore
  '{0} · {1} คน': '{0} · {1} {1|person|people}', // i18n-ignore
  '{0} · {1}–{2} น.': '{0} · {1}–{2}', // i18n-ignore
  '{0} · พิมพ์รหัสด้านล่างแทนได้': '{0} · type the code below instead', // i18n-ignore
  '{0} · เลือกอาคารที่คุณอยู่เพื่อเรียงตามระยะทาง': '{0} · pick the building you\'re in to sort by distance', // i18n-ignore
  '{0} กม.': '{0} km', // i18n-ignore
  '{0} คน': '{0} {0|person|people}', // i18n-ignore
  '{0} จะไม่รับจองใหม่จนกว่าจะเปิดอีกครั้ง นักศึกษาจะเห็นเหตุผล: “{1}”': '{0} won\'t take new bookings until it reopens. Students will see the reason: “{1}”', // i18n-ignore
  '{0} จาก {1} ครั้งที่พัก': '{0} of {1} {1|Break|Breaks}', // i18n-ignore
  '{0} จาก {1} รอบที่จบแล้ว': '{0} of {1} {1|finished session|finished sessions}', // i18n-ignore
  '{0} ชม.': '{0} h', // i18n-ignore
  '{0} ชม. {1} นาที': '{0} h {1} min', // i18n-ignore
  '{0} ที่': '{0} {0|place|places}', // i18n-ignore
  '{0} ที่นั่ง': '{0} {0|seat|seats}', // i18n-ignore
  '{0} ที่นั่งในโซนนี้': '{0} {0|seat|seats} in this zone', // i18n-ignore
  '{0} ที่เพิ่มเอง': '{0} added manually', // i18n-ignore
  '{0} น.': '{0}', // i18n-ignore
  '{0} นาที': '{0} min', // i18n-ignore
  '{0} ปิดในวันที่เลือก': '{0} closed on the selected date', // i18n-ignore
  '{0} ปิดในวันที่เลือก{1}': '{0} closed on the selected date{1}', // i18n-ignore
  '{0} พื้นที่': '{0} {0|area|areas}', // i18n-ignore
  '{0} พื้นที่ ·': '{0} {0|area|areas} ·', // i18n-ignore
  '{0} ม.': '{0} m', // i18n-ignore
  '{0} รายการ': '{0} {0|item|items}', // i18n-ignore
  '{0} วัน': '{0} {0|day|days}', // i18n-ignore
  '{0} หมดเวลาแล้ว': '{0} has ended', // i18n-ignore
  '{0} เต็มในช่วงเวลานี้': '{0} full at this time', // i18n-ignore
  '{0}/{1} คน': '{0}/{1} {1|person|people}', // i18n-ignore
  '{0}/{1} ที่นั่ง': '{0}/{1} {1|seat|seats}', // i18n-ignore
  '{0}{1} · เปลี่ยนได้เมื่อไม่มีการจองค้างในพื้นที่นี้': '{0}{1} · can be changed when this area has no pending bookings', // i18n-ignore
  '{0}ยาวเกินไป (สูงสุด {1} ตัวอักษร)': '{0} is too long (max {1} characters)', // i18n-ignore
  '{0}รูป{1}': '{0} photo{1}', // i18n-ignore
  '{0}ลบไม่ได้ถ้ายังมีการจองตั้งแต่วันนี้เป็นต้นไป ย้อนกลับไม่ได้': '{0} can\'t be deleted while it has bookings from today on. This can\'t be undone', // i18n-ignore
  '{0}สำเร็จ': '{0} done', // i18n-ignore
  '{0}เลิกทำได้ภายใน 5 วินาทีหลังยืนยัน': '{0} can be undone within 5 seconds of confirming', // i18n-ignore
  '{0}ไม่ถูกต้อง': '{0} is invalid', // i18n-ignore
  '· อาคารปิดปรับปรุงอยู่ จึงยังจองไม่ได้': '· the building is under maintenance, so it can\'t be booked yet', // i18n-ignore
  '· เปิด {0}{1}': '· open {0}{1}', // i18n-ignore
  '· เลือกแล้ว {0}': '· selected {0}', // i18n-ignore
  'กฎการใช้งาน': 'Usage rules', // i18n-ignore
  'กฎการใช้พื้นที่': 'Area rules', // i18n-ignore
  'กฎของพื้นที่นี้ · โปรดอ่านก่อนยืนยัน': 'Rules for this area · please read before confirming', // i18n-ignore
  'กติกาคะแนน': 'Scoring rules', // i18n-ignore
  'กติกาที่ระบบใช้จริงกับทุกการจอง · บันทึกแล้วมีผลทันทีกับคำขอถัดไป': 'The rules the system applies to every booking · changes apply from the next request', // i18n-ignore
  'กรอกชั้น': 'Enter the floor', // i18n-ignore
  'กรอกชื่อ (ไม่เกิน 80 ตัวอักษร)': 'Enter a name (up to 80 characters)', // i18n-ignore
  'กรอกชื่อที่ใช้แสดงในระบบ': 'Enter the name shown in the app', // i18n-ignore
  'กรอกชื่อพื้นที่': 'Enter the area name', // i18n-ignore
  'กรอกพิกัดให้ครบทั้งละติจูดและลองจิจูด': 'Enter both latitude and longitude', // i18n-ignore
  'กรอกพิกัดให้ครบทั้งละติจูดและลองจิจูด หรือเว้นว่างทั้งคู่': 'Enter both latitude and longitude, or leave both blank', // i18n-ignore
  'กรอกรหัส 6 หลักจากอีเมล': 'Enter the 6-digit code from the email', // i18n-ignore
  'กรอกรหัสผิดครบ {0} ครั้ง กรุณาขอรหัสใหม่': 'Too many wrong codes ({0} tries). Please request a new code', // i18n-ignore
  'กรอกรหัสผ่าน': 'Enter your password', // i18n-ignore
  'กรอกอีเมลของบัญชี เราจะส่งรหัส 6 หลักเพื่อให้ตั้งรหัสผ่านใหม่': 'Enter your account email. We\'ll send a 6-digit code to set a new password', // i18n-ignore
  'กรองอาคารตามสถานะ': 'Filter buildings by status', // i18n-ignore
  'กระทบการจอง {0} รายการใน 7 วันข้างหน้า': 'Affects {0} {0|booking|bookings} in the next 7 days', // i18n-ignore
  'กรุณากรอก{0}': 'Please enter {0}', // i18n-ignore
  'กรุณาระบุจำนวนคนที่มาจริง': 'Please enter how many people actually came', // i18n-ignore
  'กรุณาเข้าสู่ระบบ': 'Please sign in', // i18n-ignore
  'กรุณาเลือกที่นั่ง': 'Please choose a seat', // i18n-ignore
  'กรุณาเลือกที่นั่ง หรือเลือกโซน Walk-in': 'Please choose a seat or a walk-in zone', // i18n-ignore
  'กรุณาเลือกโซน Walk-in': 'Please choose a walk-in zone', // i18n-ignore
  'กลับจากพัก': 'Back from Break', // i18n-ignore
  'กลับพื้นที่เจ้าหน้าที่': 'Back to staff workspace', // i18n-ignore
  'กลับภายใน': 'Back within', // i18n-ignore
  'กลับมาภายใน': 'Back within', // i18n-ignore
  'กลับมาแล้ว': 'I\'m back', // i18n-ignore
  'กลับหน้านักศึกษา': 'Back to student view', // i18n-ignore
  'กลับหน้าหลัก': 'Back to home', // i18n-ignore
  'กลับไปหน้าเข้าสู่ระบบ': 'Back to sign in', // i18n-ignore
  'กล้องถูกใช้งานโดยแอปอื่นอยู่': 'The camera is in use by another app', // i18n-ignore
  'กล้องนี้ไม่รองรับการตั้งค่าที่ต้องการ': 'This camera doesn\'t support the required settings', // i18n-ignore
  'กล้องปิดอยู่': 'Camera is off', // i18n-ignore
  'กล้องใช้ได้เฉพาะบน https หรือ localhost': 'The camera only works on https or localhost', // i18n-ignore
  'กล้องใช้ได้เฉพาะบน https หรือ localhost · พิมพ์รหัสด้านล่างแทน': 'The camera only works on https or localhost · type the code below instead', // i18n-ignore
  'การจอง': 'Bookings', // i18n-ignore
  'การจองของฉัน': 'My bookings', // i18n-ignore
  'การจองถัดไปของคุณแสดงอยู่ในบัตรผ่านด้านบน': 'Your next booking is shown in the pass above', // i18n-ignore
  'การจองและ QR เช็กอิน': 'Bookings and QR check-in', // i18n-ignore
  'กำลังจอง…': 'Booking…', // i18n-ignore
  'กำลังจะมาถึง': 'Upcoming', // i18n-ignore
  'กำลังตรวจสอบการเข้าสู่ระบบ…': 'Checking your sign-in…', // i18n-ignore
  'กำลังตรวจสอบ…': 'Checking…', // i18n-ignore
  'กำลังบันทึกรูป…': 'Saving photo…', // i18n-ignore
  'กำลังบันทึก…': 'Saving…', // i18n-ignore
  'กำลังส่งรหัส…': 'Sending code…', // i18n-ignore
  'กำลังหาตำแหน่งของคุณ…': 'Finding your location…', // i18n-ignore
  'กำลังเข้าร่วม…': 'Joining…', // i18n-ignore
  'กำลังเข้าสู่ระบบ…': 'Signing in…', // i18n-ignore
  'กำลังเปิดกล้อง…': 'Opening camera…', // i18n-ignore
  'กำลังโหลดพื้นที่…': 'Loading spaces…', // i18n-ignore
  'กำลังโหลดแผนที่…': 'Loading map…', // i18n-ignore
  'กำหนดการพิเศษถัดไป': 'Next special schedule', // i18n-ignore
  'กำหนดว่าผู้ใช้เลือกที่นั่งตามหมายเลข เข้าแบบ Walk-in หรือเลือกได้ทั้งสองแบบ': 'Choose whether people pick a numbered seat, walk in, or either', // i18n-ignore
  'กำหนดแต่ละโซนด้านล่างเป็นที่นั่งตามหมายเลขหรือ Walk-in พร้อมความจุของโซน': 'Set each zone below as numbered seats or walk-in, with the zone\'s capacity', // i18n-ignore
  'ก่อน → หลัง': 'Before → after', // i18n-ignore
  'ก่อนบันทึก ระบบจะแสดงรายการให้ตรวจ และเลือกได้ว่าจะยกเลิกการจองเหล่านั้นหรือไม่': 'Before saving, the affected bookings are listed for review, and you can choose whether to cancel them', // i18n-ignore
  'ก่อนยืนยัน': 'Before confirming', // i18n-ignore
  'ขยับหมุดทีละ 2 เมตร': 'Move the pin 2 m at a time', // i18n-ignore
  'ขยับหมุดไปทาง{0} 2 เมตร': 'Move the pin 2 m {0}', // i18n-ignore
  'ขยายเวลา': 'Extended', // i18n-ignore
  'ขยายเวลา / 24 ชม.': 'Extended / 24 h', // i18n-ignore
  'ขวา': 'right', // i18n-ignore
  'ขอรหัสบ่อยเกินไป กรุณาลองใหม่ในอีก 1 ชั่วโมง': 'Too many code requests. Please try again in an hour', // i18n-ignore
  'ขอรหัสใหม่ได้อีกครั้งใน {0} วินาที': 'You can request a new code in {0} seconds', // i18n-ignore
  'ขออภัยที่นั่งเต็มแล้ว': 'Sorry, this seat is already taken', // i18n-ignore
  'ขั้นที่ {0} จาก 2 ·': 'Step {0} of 2 ·', // i18n-ignore
  'ขั้นที่ {0} จาก {1}': 'Step {0} of {1}', // i18n-ignore
  'ขั้นที่ {0} จาก {1} · {2}': 'Step {0} of {1} · {2}', // i18n-ignore
  'ขึ้น': 'up', // i18n-ignore
  'ข้อมูลที่ส่งมาไม่ถูกต้อง': 'The data sent is invalid', // i18n-ignore
  'ข้อมูลบัญชี': 'Account details', // i18n-ignore
  'ข้าม': 'Skip', // i18n-ignore
  'ข้ามไปเนื้อหาหลัก': 'Skip to main content', // i18n-ignore
  'คน': 'people', // i18n-ignore
  'คนที่เช็กอินแล้วเทียบกับความจุ เฉลี่ยเฉพาะชั่วโมงที่อาคารเปิด · ช่อง – คือไม่เปิดในช่วงนี้': 'People checked in versus capacity, averaged over open hours only · – means closed at this time', // i18n-ignore
  'คลิกบนแผนที่หรือลากหมุดเพื่อย้าย · พิมพ์ตัวเลขแล้วหมุดจะย้ายตาม': 'Click the map or drag the pin to move it · typing numbers moves the pin too', // i18n-ignore
  'คลิกบนแผนที่เพื่อปักหมุด': 'Click the map to drop a pin', // i18n-ignore
  'คลิกบนแผนที่เพื่อปักหมุดพื้นที่นี้': 'Click the map to pin this area', // i18n-ignore
  'คลิกวันที่เพื่อตั้งวันหยุด ปิดปรับปรุง หรือขยายเวลาช่วงสอบ': 'Click a date to set a holiday, a maintenance closure or exam-period hours', // i18n-ignore
  'ความจุ': 'Capacity', // i18n-ignore
  'ความจุ (คน)': 'Capacity (people)', // i18n-ignore
  'ความจุ 1–500 คน': 'Capacity 1–500 people', // i18n-ignore
  'ความจุ Walk-in (คน)': 'Walk-in capacity (people)', // i18n-ignore
  'ความจุ Walk-in ของโซนนี้จะถูกนำออกจากความจุของพื้นที่ รูปโซนจะถูกลบด้วย': 'This zone\'s walk-in capacity will be removed from the area\'s capacity, and the zone photo deleted', // i18n-ignore
  'ความจุสูงสุด (คน)': 'Maximum capacity (people)', // i18n-ignore
  'ความยาว Break': 'Break length', // i18n-ignore
  'ความหนาแน่นรายพื้นที่รายชั่วโมง และอัตราการใช้งานผิดเงื่อนไข': 'Hourly density per area and rule-breaking rates', // i18n-ignore
  'ความหนาแน่นเฉลี่ย (%) · พื้นที่ × ชั่วโมง': 'Average density (%) · area × hour', // i18n-ignore
  'ความหนาแน่นในขั้นนี้คำนวณจากการจองในรอบที่เลือก ไม่ใช่จำนวนคนตอนนี้': 'Density at this step comes from bookings for the selected time, not people here now', // i18n-ignore
  'คะแนน': 'pts', // i18n-ignore
  'คะแนนคำนวณจากประวัติการจองทั้งหมดด้วยค่าปัจจุบัน การเปลี่ยนค่าจึงมีผลกับคะแนนย้อนหลังด้วย': 'Scores are computed from the whole booking history with the current values, so changes also re-score the past', // i18n-ignore
  'คะแนนเครดิต': 'Credit score', // i18n-ignore
  'คะแนนเครดิต {0} จาก 100': 'Credit score {0} out of 100', // i18n-ignore
  'คะแนนเครดิตของคุณ': 'Your credit score', // i18n-ignore
  'คะแนนเครดิตต่ำกว่า {0} งดจองถึง {1}': 'Credit score below {0}: no bookings until {1}', // i18n-ignore
  'คะแนนเครดิตต่ำกว่า {0} จองได้วันละ 1 ครั้ง': 'Credit score below {0}: one booking per day', // i18n-ignore
  'คะแนนเครดิตระดับจำกัด จองได้วันละ 1 ชั่วโมง': 'Limited credit tier: 1 hour per day', // i18n-ignore
  'คัดลอก': 'Copy', // i18n-ignore
  'คัดลอกแล้ว': 'Copied', // i18n-ignore
  'คำอธิบาย': 'Description', // i18n-ignore
  'คำอธิบายสถานะที่นั่ง': 'Seat status legend', // i18n-ignore
  'คำอธิบายสัญลักษณ์ความหนาแน่น': 'Density legend', // i18n-ignore
  'คำเชิญเข้าร่วมห้องประชุม': 'Meeting room invitation', // i18n-ignore
  'คิวแจ้งเตือน': 'Alert queue', // i18n-ignore
  'คืนที่นั่งให้คนอื่นแล้ว ไม่มีการหักคะแนน · จองใหม่ได้ทันที': 'Seat returned for others, no points deducted · you can book again right away', // i18n-ignore
  'คุณจองเวลานี้ไว้แล้วที่': 'You already booked this time at', // i18n-ignore
  'คุณจองแล้ว': 'Booked', // i18n-ignore
  'คุณจองไว้แล้วที่ {0}': 'You already booked at {0}', // i18n-ignore
  'คุณมีการจองอื่นในช่วงเวลานี้แล้ว': 'You already have another booking at this time', // i18n-ignore
  'คุณอยู่ในกลุ่มนี้แล้ว': 'You\'re already in this group', // i18n-ignore
  'คุณอยู่ในกลุ่มนี้แล้ว · ดูการจอง': 'You\'re already in this group · view booking', // i18n-ignore
  'คุณได้จองในเวลานี้ไปแล้ว จองซ้อนเวลาเดียวกันไม่ได้': 'You\'ve already booked this time; overlapping bookings aren\'t allowed', // i18n-ignore
  'ค่าของ {0} ต้องเป็นจำนวนเต็ม {1} ถึง {2}': '{0} must be a whole number from {1} to {2}', // i18n-ignore
  'ค่าของ {0} ไม่ถูกต้อง': '{0} has an invalid value', // i18n-ignore
  'ค่าเริ่มต้น {0}': 'Default {0}', // i18n-ignore
  'ค้นหา': 'Search', // i18n-ignore
  'ค้นหา กรองตามสิ่งอำนวยความสะดวก แล้วเลือกที่นั่งที่ใช่': 'Search, filter by facilities, then pick the right seat', // i18n-ignore
  'ค้นหาชื่อพื้นที่ อาคาร หรือสิ่งอำนวยความสะดวก': 'Search by area, building or facility', // i18n-ignore
  'ค้นหาที่นั่ง': 'Search seats', // i18n-ignore
  'ค้นหาพื้นที่': 'Search areas', // i18n-ignore
  'ค้นหาและตัวกรอง': 'Search and filters', // i18n-ignore
  'งดจอง {0} วัน': 'No bookings for {0} {0|day|days}', // i18n-ignore
  'งดจองชั่วคราว แล้วรีเซ็ตคะแนน': 'Temporarily suspended, then the score resets', // i18n-ignore
  'งดจองถึง {0}': 'No bookings until {0}', // i18n-ignore
  'งดใช้เสียงโดยเด็ดขาด': 'Strict silence', // i18n-ignore
  'จ.': 'Mon', // i18n-ignore
  'จอ Smart TV / HDMI': 'Smart TV / HDMI', // i18n-ignore
  'จอง': 'Book', // i18n-ignore
  'จอง {0}': 'Book {0}', // i18n-ignore
  'จองที่นั่ง': 'Book a seat', // i18n-ignore
  'จองที่นั่งตอนนี้': 'Book a seat now', // i18n-ignore
  'จองที่นั่งแล้ว QR เช็กอินและตัวจับเวลาจะแสดงที่นี่': 'Book a seat and your QR check-in and timer will show here', // i18n-ignore
  'จองที่นั่งใหม่': 'Book a new seat', // i18n-ignore
  'จองที่นี่': 'Book here', // i18n-ignore
  'จองรอบ {0} น. ล่วงหน้า': 'Book the {0} session in advance', // i18n-ignore
  'จองรอบถัดไป': 'Book the next session', // i18n-ignore
  'จองรอบถัดไปล่วงหน้า': 'Book the next session in advance', // i18n-ignore
  'จองรอบถัดไปได้ทันที': 'You can book the next session right away', // i18n-ignore
  'จองรอบถัดไปไว้ล่วงหน้าได้เลย ที่นั่งจะรอคุณตอนอาคารเปิด': 'Book the next session now and your seat will be waiting when the building opens', // i18n-ignore
  'จองระบุที่นั่ง': 'Fixed seat', // i18n-ignore
  'จองระบุที่นั่ง (FIXED_SEAT)': 'Fixed seat (FIXED_SEAT)', // i18n-ignore
  'จองล่วงหน้าสำหรับรอบถัดไป': 'Book ahead for the next session', // i18n-ignore
  'จองล่วงหน้าได้': 'Book up to', // i18n-ignore
  'จองล่วงหน้าได้ (ช่วงสอบ)': 'Book up to (exam period)', // i18n-ignore
  'จองล่วงหน้าได้ไม่เกิน {0} วัน': 'You can book up to {0} {0|day|days} ahead', // i18n-ignore
  'จองสำเร็จ{0} · {1}': 'Booked{0} · {1}', // i18n-ignore
  'จองหรือเข้าใช้ได้ทันที': 'Book or use right away', // i18n-ignore
  'จองห้องประชุมกลุ่ม': 'Book a group meeting room', // i18n-ignore
  'จองเพิ่ม': 'Book more', // i18n-ignore
  'จองเมื่อ': 'Booked on', // i18n-ignore
  'จองแล้ว · รอเช็กอิน': 'Booked · awaiting check-in', // i18n-ignore
  'จองได้ 1 คนต่อ 1 ที่นั่ง ต้องเลือกที่นั่งก่อนยืนยัน': 'One person per seat; choose a seat before confirming', // i18n-ignore
  'จองได้ตามปกติ': 'Normal booking', // i18n-ignore
  'จองได้ทันทีโดยไม่กำหนดจำนวนผู้ใช้ขั้นต่ำ รับได้สูงสุด {0} คน': 'Books instantly with no minimum group; up to {0} {0|person|people}', // i18n-ignore
  'จองได้วันละ 1 ครั้ง': 'One booking per day', // i18n-ignore
  'จองได้สูงสุดต่อคนต่อวัน': 'Max per person per day', // i18n-ignore
  'จองได้สูงสุดวันละ {0} ชั่วโมง{1}': 'Up to {0} hours per day{1}', // i18n-ignore
  'จองได้สูงสุดวันละ {0} ชั่วโมง{1}{2}': 'Up to {0} hours per day{1}{2}', // i18n-ignore
  'จะกลับเป็นนักศึกษาทันที และสแกนเช็กอินไม่ได้อีก': 'They become a student again right away and can no longer scan check-ins', // i18n-ignore
  'จัดการพื้นที่': 'Manage spaces', // i18n-ignore
  'จัดการหลายอาคาร': 'Manage several buildings', // i18n-ignore
  'จันทร์': 'Monday', // i18n-ignore
  'จาก 100 ·': 'out of 100 ·', // i18n-ignore
  'จาก {0} ที่นั่ง': 'of {0} {0|seat|seats}', // i18n-ignore
  'จาก{0}': 'of{0}', // i18n-ignore
  'จากการจองจริง {0} ถึง {1} · ความหนาแน่นรายพื้นที่รายชั่วโมง และอัตราการใช้งานผิดเงื่อนไข': 'From real bookings {0} to {1} · hourly density per area and rule-breaking rates', // i18n-ignore
  'จากการตั้งค่า': 'From settings', // i18n-ignore
  'จำกัด': 'Limited', // i18n-ignore
  'จำนวน': 'Count', // i18n-ignore
  'จำนวนการจอง': 'Bookings', // i18n-ignore
  'จำนวนขั้นต่ำ': 'Minimum', // i18n-ignore
  'จำนวนขั้นต่ำต้องไม่เกินความจุของห้อง': 'The minimum can\'t exceed the room\'s capacity', // i18n-ignore
  'จำนวนคนที่มาจริง': 'People who actually came', // i18n-ignore
  'จำนวนที่นั่ง': 'Number of seats', // i18n-ignore
  'จำนวนที่นั่ง 1–200': 'Number of seats 1–200', // i18n-ignore
  'จำนวนที่นั่งไม่ถูกต้อง': 'Invalid number of seats', // i18n-ignore
  'จำนวนที่มาเช็กอิน': 'People checked in', // i18n-ignore
  'จุคนได้มากที่สุด': 'Maximum people', // i18n-ignore
  'ชวนเพื่อนจองห้องประชุมได้ในไม่กี่วินาที': 'Invite friends to a meeting room in seconds', // i18n-ignore
  'ชวนเพื่อนสแกน QR ในหน้ารายละเอียดก่อนลิงก์หมดอายุ': 'Invite friends to scan the QR on the details page before the link expires', // i18n-ignore
  'ชวนเพื่อนสแกนเพื่อเข้าร่วม': 'Invite friends to scan and join', // i18n-ignore
  'ชั่วโมง': 'hours', // i18n-ignore
  'ชั้น': 'Floor', // i18n-ignore
  'ชั้น 2': 'Floor 2', // i18n-ignore
  'ชั้นและโซน': 'Zone', // i18n-ignore
  'ชื่อที่แสดง': 'Display name', // i18n-ignore
  'ชื่อพื้นที่': 'Area name', // i18n-ignore
  'ชื่ออาคาร': 'Building name', // i18n-ignore
  'ชื่อโซน': 'Zone name', // i18n-ignore
  'ชื่อโซน Walk-in เช่น ลานริมสวน': 'Walk-in zone name, e.g. Garden terrace', // i18n-ignore
  'ชื่อโซนซ้ำกันในพื้นที่นี้': 'That zone name is already used in this area', // i18n-ignore
  'ชื่อโซนใหม่': 'New zone name', // i18n-ignore
  'ชื่อโซนใหม่ เช่น โซน C · ริมหน้าต่าง': 'New zone name, e.g. Zone C · window side', // i18n-ignore
  'ช่วงนี้มีชั่วโมงที่เต็ม ผ่านไปแล้ว ปิดรับเช็กอินแล้ว หรือคุณจองไว้แล้ว · เลื่อนเวลาเริ่มหรือสิ้นสุด': 'Part of this range is full, over, closed for check-in, or already yours · move the start or end', // i18n-ignore
  'ช่วงเช็กอิน': 'Check-in window', // i18n-ignore
  'ช่วงเวลา': 'Time', // i18n-ignore
  'ช่วงเวลาที่จะใช้': 'Time you\'ll use', // i18n-ignore
  'ช่วงเวลาที่เลือก': 'Selected time', // i18n-ignore
  'ช่วงเวลานี้ผ่านไปแล้ว': 'This time has already passed', // i18n-ignore
  'ช่วงเวลาไม่ถูกต้อง (7 หรือ 30 วัน)': 'Invalid range (7 or 30 days)', // i18n-ignore
  'ซ่อนรหัสผ่าน': 'Hide password', // i18n-ignore
  'ซ้าย': 'left', // i18n-ignore
  'ดูการจองเดิม →': 'View existing booking →', // i18n-ignore
  'ดูการจองและ QR': 'View bookings and QR', // i18n-ignore
  'ดูความหนาแน่นแบบเรียลไทม์': 'See density in real time', // i18n-ignore
  'ดูตารางเวลาอาคาร': 'See building hours', // i18n-ignore
  'ดูพื้นที่ทั้งหมด': 'See all spaces', // i18n-ignore
  'ดูพื้นที่ทั้งหมดพร้อมรูป': 'See all spaces with photos', // i18n-ignore
  'ดูพื้นที่ในอาคารนี้': 'See areas in this building', // i18n-ignore
  'ดูรอบอื่นของ': 'Other times at', // i18n-ignore
  'ดูรูป{0}ขนาดเต็ม': 'View {0} photo full size', // i18n-ignore
  'ดูวันถัดไป': 'See the next day', // i18n-ignore
  'ดูว่าที่ไหนยังว่าง': 'See where\'s free', // i18n-ignore
  'ดูแผนที่ความหนาแน่น': 'See the density map', // i18n-ignore
  'ดูแผนที่ความหนาแน่นสด': 'See the live density map', // i18n-ignore
  'ตรงเงื่อนไขและว่าง {0} ที่': '{0} {0|place|places} match and are free', // i18n-ignore
  'ตรวจกล่องจดหมายและโฟลเดอร์สแปม': 'Check your inbox and spam folder', // i18n-ignore
  'ตรวจที่นั่ง {0} แล้ว': 'Seat {0} checked', // i18n-ignore
  'ตรวจที่นั่ง {0} แล้ว?': 'Seat {0} checked?', // i18n-ignore
  'ตรวจพื้นที่': 'Patrol', // i18n-ignore
  'ตรวจสอบสถานที่ก่อนยืนยัน': 'Check the place before confirming', // i18n-ignore
  'ตรวจแล้ว': 'Checked', // i18n-ignore
  'ตอนนี้': 'Now', // i18n-ignore
  'ตอนนี้{0}{1}': 'Now: {0}{1}', // i18n-ignore
  'ตอนนี้ที่ไหนยังว่าง?': 'Where\'s free right now?', // i18n-ignore
  'ตอนนี้ทุกพื้นที่เต็ม': 'Every space is full right now', // i18n-ignore
  'ตอนนี้ปิดอยู่ · {0}': 'Closed now · {0}', // i18n-ignore
  'ตอนนี้ปิดอยู่{0}': 'Closed now{0}', // i18n-ignore
  'ตัวอย่างบนมอนิเตอร์': 'Monitor preview', // i18n-ignore
  'ตั้งค่าที่นั่ง': 'Seat setup', // i18n-ignore
  'ตั้งชื่อโซน': 'Name the zone', // i18n-ignore
  'ตั้งรหัสผ่าน': 'Set password', // i18n-ignore
  'ตั้งรหัสผ่านใหม่และเข้าสู่ระบบ': 'Set a new password and sign in', // i18n-ignore
  'ตั้งวันหยุดราชการ ปิดปรับปรุง หรือเปิด 24 ชม. ช่วงสอบ ระบบจะเตือนถ้ามีนักศึกษาจองไว้แล้ว': 'Set public holidays, maintenance closures or 24-hour exam-period opening. You\'ll be warned if students have already booked', // i18n-ignore
  'ตั้งในฐานข้อมูล': 'Set in the database', // i18n-ignore
  'ตามตาราง': 'Weekly schedule', // i18n-ignore
  'ตามตารางประจำสัปดาห์': 'Weekly schedule', // i18n-ignore
  'ตามเวลา': 'By schedule', // i18n-ignore
  'ตารางปกติ: {0}': 'Regular hours: {0}', // i18n-ignore
  'ตารางประจำสัปดาห์': 'Weekly schedule', // i18n-ignore
  'ตำแหน่งบนแผนที่': 'Map location', // i18n-ignore
  'ติดต่อผู้ดูแลระบบ': 'Contact an administrator', // i18n-ignore
  'ต่อช่อง': 'per slot', // i18n-ignore
  'ต่างจากที่ลงชื่อไว้ ({0} คน) แต่ยังอยู่ในเงื่อนไขของห้อง': 'Differs from the sign-up count ({0} {0|person|people}) but within the room\'s limits', // i18n-ignore
  'ต้อง {0} คน': 'Needs {0} {0|person|people}', // i18n-ignore
  'ต้องมีผู้ใช้อย่างน้อย {0} คน ผู้จองจะได้ QR code ให้เพื่อนสแกนเข้าร่วมภายในเวลาที่กำหนด': 'At least {0} {0|person|people} are needed. The booker gets a QR code for friends to scan and join in time', // i18n-ignore
  'ต้องมีอย่างน้อย {0} คน ภายใน {1} นาทีหลังเริ่มรอบ ไม่อย่างนั้นห้องจะถูกปล่อยคืน': 'At least {0} {0|person|people} within {1} minutes of the start, or the room is released', // i18n-ignore
  'ต้องระบุเวลาครบทั้ง 7 วัน': 'All 7 days need their hours set', // i18n-ignore
  'ต้องลงท้ายด้วย @{0}': 'Must end with @{0}', // i18n-ignore
  'ต้องสแกนเช็กอินก่อนนับถอยหลังหมด': 'Scan to check in before the countdown ends', // i18n-ignore
  'ถัดไป': 'Next', // i18n-ignore
  'ถึง {0} น.': 'until {0}', // i18n-ignore
  'ถึง {0} น. ({1})': 'until {0} ({1})', // i18n-ignore
  'ทับกับช่วงที่ถูกจองแล้ว {0}–{1} · เลื่อนเวลาเริ่มหรือสิ้นสุด': 'Overlaps a booked range {0}–{1} · move the start or end', // i18n-ignore
  'ทั้งพื้นที่': 'Whole area', // i18n-ignore
  'ทั้งพื้นที่ (Walk-in)': 'Whole area (Walk-in)', // i18n-ignore
  'ทั้งวัน': 'All day', // i18n-ignore
  'ทั้งวัน 24 ชม.': 'All day, 24 h', // i18n-ignore
  'ทั้งหมด': 'All', // i18n-ignore
  'ทั้งห้อง': 'Whole room', // i18n-ignore
  'ทางเดิน ▶': 'Aisle ▶', // i18n-ignore
  'ทำรายการไม่สำเร็จ ลองอีกครั้ง': 'Something went wrong. Please try again', // i18n-ignore
  'ที่ ใน {0} อาคาร': 'places in {0} {0|building|buildings}', // i18n-ignore
  'ที่นั่ง': 'Seat', // i18n-ignore
  'ที่นั่ง {0} · {1}{2}{3}': 'Seat {0} · {1}{2}{3}', // i18n-ignore
  'ที่นั่ง {0}–{1}': 'Seats {0}–{1}', // i18n-ignore
  'ที่นั่งจะถูกปล่อยให้คนอื่นจองต่อทันที ยกเลิกแล้วกู้คืนไม่ได้': 'The seat is released for others to book right away. A cancellation can\'t be undone', // i18n-ignore
  'ที่นั่งตามหมายเลข': 'Numbered seats', // i18n-ignore
  'ที่นั่งตามหมายเลข ({0})': 'Numbered seats ({0})', // i18n-ignore
  'ที่นั่งที่มีประวัติการจองจะถูกเก็บถาวรแทนการลบ เพิ่มรหัสเดิมอีกครั้งเพื่อนำกลับมา': 'Seats with booking history are archived instead of deleted. Add the same code again to bring one back', // i18n-ignore
  'ที่นั่งที่ระบบปล่อยคืนเพราะไม่เช็กอินใน {0} นาที หรือพักเกินเวลา · ไปตรวจว่าว่างจริงแล้วกด "ตรวจแล้ว" · จัดกลุ่มตามอาคารและชั้น': 'Seats the system released for no check-in within {0} min or an overrun Break · check they\'re really free, then tap "Checked" · grouped by building and floor', // i18n-ignore
  'ที่นั่งนี้ถูกจองแล้ว': 'This seat is already booked', // i18n-ignore
  'ที่นั่งนี้มีประวัติการจองแล้ว เปลี่ยนรหัสไม่ได้ ให้เพิ่มที่นั่งใหม่แทน': 'This seat has booking history, so its code can\'t change. Add a new seat instead', // i18n-ignore
  'ที่นั่งนี้ยังมีการจองที่ใช้งานอยู่': 'This seat still has an active booking', // i18n-ignore
  'ที่นั่งนี้ยังมีผู้จองอยู่ หรือไม่ได้ถูกปล่อยโดยระบบ': 'This seat is still booked, or wasn\'t released by the system', // i18n-ignore
  'ที่นั่งยังเป็นของคุณ · กลับไม่ทันเวลา ระบบจะปล่อยที่นั่ง{0}': 'The seat is still yours · come back late and the system releases it{0}', // i18n-ignore
  'ที่นั่งอิสระ': 'Free seating', // i18n-ignore
  'ที่นั่งอื่น': 'Other seats', // i18n-ignore
  'ที่นั่งในโซนนี้จะยังอยู่ แต่จะไม่มีโซน รูปโซนจะถูกลบด้วย': 'Seats in this zone stay but lose their zone, and the zone photo is deleted', // i18n-ignore
  'ที่เลือก': 'Selected', // i18n-ignore
  'ทุกที่นั่งในพื้นที่นี้ใช้งานตามเวลา': 'Every seat in this area is used by the hour', // i18n-ignore
  'ทุกอาคารปิดอยู่ตามเวลาเปิด–ปิดของแต่ละอาคาร': 'All buildings are closed according to their opening hours', // i18n-ignore
  'นอกเวลาเปิดของ{0} ({1} น.)': 'Outside {0}\'s opening hours ({1})', // i18n-ignore
  'นักศึกษาจองได้เฉพาะช่วงเวลาที่อยู่ในเวลาเปิด รอบละ 1 ชั่วโมง': 'Students can only book within opening hours, one hour per session', // i18n-ignore
  'นักศึกษาเห็นกฎเหล่านี้ก่อนกดยืนยันการจอง': 'Students see these rules before confirming a booking', // i18n-ignore
  'นับจากเช็กอินถึงเช็กเอาต์หรือจบรอบ': 'From check-in to check-out or the end of the session', // i18n-ignore
  'นับถอยหลังเวลาพัก': 'Counting down the Break', // i18n-ignore
  'นั่งที่ว่างใน': 'Sit anywhere free in', // i18n-ignore
  'นั่งอิสระ': 'Free seating', // i18n-ignore
  'นาที': 'min', // i18n-ignore
  'นำน้ำดื่มเข้าได้เฉพาะขวดมีฝาปิด': 'Covered water bottles only', // i18n-ignore
  'นำสิทธิ์ของ {0} ออก': 'Remove {0}\'s access', // i18n-ignore
  'นำสิทธิ์ออก': 'Remove access', // i18n-ignore
  'นำสิทธิ์เจ้าหน้าที่ของ {0} ออกแล้ว': 'Removed staff access for {0}', // i18n-ignore
  'นำสิทธิ์เจ้าหน้าที่ออก?': 'Remove staff access?', // i18n-ignore
  'นำออก': 'Remove', // i18n-ignore
  'นโยบาย': 'Policies', // i18n-ignore
  'นโยบายการจอง': 'Booking policies', // i18n-ignore
  'บัญชีของคุณ': 'Your account', // i18n-ignore
  'บัญชีของฉัน': 'My account', // i18n-ignore
  'บัญชีนี้ไม่มีสิทธิ์เข้าหน้านี้ ติดต่อผู้ดูแลระบบเพื่อขอสิทธิ์': 'This account can\'t open this page. Contact an administrator for access', // i18n-ignore
  'บัตรผ่าน เช็กอิน พัก เช็กเอาต์ และประวัติการจองทั้งหมด': 'Your pass, check-in, Break, check-out and full booking history', // i18n-ignore
  'บัตรผ่านที่ใช้อยู่': 'Active pass', // i18n-ignore
  'บันทึก': 'Save', // i18n-ignore
  'บันทึก {0}': 'Save {0}', // i18n-ignore
  'บันทึก {0} คน เมื่อ {1}': 'Recorded {0} {0|person|people} at {1}', // i18n-ignore
  'บันทึก {0} แล้ว': 'Saved {0}', // i18n-ignore
  'บันทึก{0} แล้ว{1}': 'Saved {0}{1}', // i18n-ignore
  'บันทึกตารางประจำสัปดาห์': 'Save weekly schedule', // i18n-ignore
  'บันทึกพื้นที่': 'Save area', // i18n-ignore
  'บันทึกพื้นที่แล้ว': 'Area saved', // i18n-ignore
  'บันทึกรูปแบบที่นั่ง': 'Save seating mode', // i18n-ignore
  'บันทึกวันนี้': 'Save this day', // i18n-ignore
  'บันทึกอาคารแล้ว': 'Building saved', // i18n-ignore
  'บันทึกเวลาเปิด–ปิดแล้ว': 'Opening hours saved', // i18n-ignore
  'บันทึกเวลาเปิด–ปิดแล้ว · ยกเลิกการจอง {0} รายการ': 'Opening hours saved · {0} {0|booking|bookings} cancelled', // i18n-ignore
  'บันทึกและยกเลิกการจอง': 'Save and cancel bookings', // i18n-ignore
  'บันทึกแล้ว {0} น.': 'Saved at {0}', // i18n-ignore
  'บันทึกแล้ว · {0} ที่': 'Saved · {0} {0|place|places}', // i18n-ignore
  'บันทึกโดยคงการจองไว้': 'Save and keep bookings', // i18n-ignore
  'บันทึกไม่สำเร็จ': 'Couldn\'t save', // i18n-ignore
  'ปกติ': 'Normal', // i18n-ignore
  'ปฏิทิน {0}': 'Calendar {0}', // i18n-ignore
  'ปฏิทินวันพิเศษ': 'Special dates calendar', // i18n-ignore
  'ประวัติ': 'History', // i18n-ignore
  'ประวัติการแก้ไข': 'Change history', // i18n-ignore
  'ประวัติคะแนน': 'Score history', // i18n-ignore
  'ประเภท': 'Type', // i18n-ignore
  'ประเภทการสแกน': 'Scan type', // i18n-ignore
  'ประเภทพื้นที่': 'Space type', // i18n-ignore
  'ประเภทพื้นที่ไม่ถูกต้อง': 'Invalid space type', // i18n-ignore
  'ปรับปรุง': 'Maintenance', // i18n-ignore
  'ปลั๊กไฟ': 'Power outlets', // i18n-ignore
  'ปลั๊กไฟ WIFI หรือห้องประชุม': 'Outlets, Wi-Fi or meeting rooms', // i18n-ignore
  'ปล่อยที่นั่งใน': 'Releases seat in', // i18n-ignore
  'ปักหมุดพื้นที่บนแผนที่ (อาคารนี้ยังไม่มีพิกัด)': 'Pin the area on the map (this building has no coordinates yet)', // i18n-ignore
  'ปานกลาง': 'Moderate', // i18n-ignore
  'ปานกลาง 50–79%': 'Moderate 50–79%', // i18n-ignore
  'ปานกลาง • 64%': 'Moderate • 64%', // i18n-ignore
  'ปิด': 'Closed', // i18n-ignore
  'ปิด {0} น.': 'Closes {0}', // i18n-ignore
  'ปิด{0}': 'Closed{0}', // i18n-ignore
  'ปิดกล้อง': 'Turn camera off', // i18n-ignore
  'ปิดกล้องอัตโนมัติเมื่อเสร็จ/ออก': 'Turn the camera off when done or leaving', // i18n-ignore
  'ปิดกล้องแล้ว': 'Camera turned off', // i18n-ignore
  'ปิดตัวแก้ไขวัน': 'Close day editor', // i18n-ignore
  'ปิดทำการ': 'Closed', // i18n-ignore
  'ปิดปรับปรุง': 'Under maintenance', // i18n-ignore
  'ปิดปรับปรุง {0} อาคาร?': 'Close {0} {0|building|buildings} for maintenance?', // i18n-ignore
  'ปิดปรับปรุงชั่วคราว: {0} · ยังจองไม่ได้จนกว่าจะเปิดอีกครั้ง': 'Temporarily closed for maintenance: {0} · can\'t be booked until it reopens', // i18n-ignore
  'ปิดปรับปรุง…': 'Close for maintenance…', // i18n-ignore
  'ปิดรับสมาชิกใน': 'Closes to new members in', // i18n-ignore
  'ปิดรับแล้ว': 'Closed', // i18n-ignore
  'ปิดรายละเอียดอาคาร': 'Close building details', // i18n-ignore
  'ปิดอยู่': 'Closed now', // i18n-ignore
  'ปิดอยู่: นักศึกษาไม่เห็นคะแนน และจองได้โดยไม่ถูกจำกัดตามคะแนน': 'Off: students don\'t see scores and bookings aren\'t limited by score', // i18n-ignore
  'ปิดและยกเลิกการจอง': 'Close and cancel bookings', // i18n-ignore
  'ปิดโดยคงการจองไว้': 'Close and keep bookings', // i18n-ignore
  'ผังที่นั่ง': 'Seat map', // i18n-ignore
  'ผู้ดูแลระบบ': 'Administrator', // i18n-ignore
  'ผู้ดูแลระบบ · จัดการพื้นที่ สิทธิ์ และนโยบายได้': 'Administrator · manages spaces, access and policies', // i18n-ignore
  'ผู้ดูแลระบบกำหนดผ่าน ADMIN_EMAILS ในการตั้งค่าเซิร์ฟเวอร์ (.env หรือ Vercel) จึงเปลี่ยนจากหน้านี้ไม่ได้': 'Administrators are set with ADMIN_EMAILS in the server settings (.env or Vercel), so they can\'t be changed here', // i18n-ignore
  'ผู้ใช้จองตามความจุโดยไม่เลือกที่นั่ง · ที่นั่งตามหมายเลขจะไม่เปิดให้จอง (ข้อมูลที่นั่งยังเก็บไว้ เปลี่ยนกลับได้)': 'People book by capacity without picking a seat · numbered seats won\'t be bookable (seat data is kept; you can switch back)', // i18n-ignore
  'ผู้ใช้จะจองพื้นที่นี้ไม่ได้อีก ถ้ามีประวัติการจอง ระบบจะเก็บถาวรแทนการลบ (ลบไม่ได้หากยังมีการจองที่ใช้งานอยู่)': 'People can no longer book this area. If it has booking history it\'s archived instead of deleted (it can\'t be deleted while bookings are active)', // i18n-ignore
  'ผู้ใช้จะเห็นภาพกราฟิกตามประเภทพื้นที่แทนจนกว่าจะอัปโหลดรูปใหม่': 'People see an illustration for the space type until a new photo is uploaded', // i18n-ignore
  'ผู้ใช้ต้องเลือกที่นั่งตามหมายเลข · ต้องมีที่นั่งอย่างน้อย 1 ที่ · โซน Walk-in จะไม่เปิดให้จอง (ข้อมูลโซนยังเก็บไว้)': 'People must pick a numbered seat · at least 1 seat is needed · walk-in zones won\'t be bookable (zone data is kept)', // i18n-ignore
  'ผู้ใช้เลือกที่นั่ง เช่น A01 · มอนิเตอร์แสดงผังที่นั่ง': 'People pick a seat, e.g. A01 · the monitor shows a seat map', // i18n-ignore
  'ผู้ใช้เลือกที่นั่งตามหมายเลข เช่น A01 · จัดการโซนและผังที่นั่ง': 'People pick a numbered seat, e.g. A01 · manage zones and the seat map', // i18n-ignore
  'ผู้ใช้เลือกโซนก่อนเลือกที่นั่ง และเห็นรูปโซนก่อนยืนยันการจอง': 'People choose a zone before a seat and see the zone photo before confirming', // i18n-ignore
  'ผ่านไปแล้ว': 'Past', // i18n-ignore
  'พ.': 'Wed', // i18n-ignore
  'พบ': 'Found', // i18n-ignore
  'พรุ่งนี้': 'Tomorrow', // i18n-ignore
  'พร้อมสแกน': 'Ready to scan', // i18n-ignore
  'พฤ.': 'Thu', // i18n-ignore
  'พฤหัสบดี': 'Thursday', // i18n-ignore
  'พัก (Break Pass)': 'Break (Break Pass)', // i18n-ignore
  'พัก {0}': 'Break {0}', // i18n-ignore
  'พัก {0} นาที (เกินสิทธิ์{1})': 'Break {0} min (over the limit{1})', // i18n-ignore
  'พักชั่วคราว': 'On Break', // i18n-ignore
  'พักเกินเวลา': 'Break overrun', // i18n-ignore
  'พักเกินเวลา · {0}': 'Break overrun · {0}', // i18n-ignore
  'พักเกินเวลาโดยไม่กลับมาสแกน': 'Break ran out without scanning back', // i18n-ignore
  'พักได้ 1 ครั้ง {0} นาที (ช่วงมื้ออาหาร {1} นาที) · เช็กเอาต์ได้ทุกเมื่อโดยไม่เสียคะแนน': 'One Break of {0} min ({1} min at meal times) · check out any time with no penalty', // i18n-ignore
  'พักได้เมื่อเช็กอินแล้วเท่านั้น': 'You can only take a Break after checking in', // i18n-ignore
  'พิกัดไม่ถูกต้อง: ละติจูด −90 ถึง 90 และลองจิจูด −180 ถึง 180 (ตัวเลขทศนิยม)': 'Invalid coordinates: latitude −90 to 90 and longitude −180 to 180 (decimals)', // i18n-ignore
  'พิมพ์รหัส BK- ใต้ QR ในบัตรผ่านด้านล่างแทนได้': 'You can type the BK- code under the QR in your pass below instead', // i18n-ignore
  'พื้นที่': 'Spaces', // i18n-ignore
  'พื้นที่ {0} แห่งในอาคารนี้จะถูกลบไปด้วย (พื้นที่ที่มีประวัติการจองจะถูกเก็บไว้แทน) รวมทั้งเวลาเปิด–ปิดและรูปอาคาร': '{0} {0|area|areas} in this building will be deleted too (areas with booking history are kept instead), with its opening hours and photo', // i18n-ignore
  'พื้นที่ต้องมีอย่างน้อย 1 ที่นั่ง ลบพื้นที่แทนหากไม่ใช้แล้ว': 'An area needs at least 1 seat. Delete the area instead if it\'s no longer used', // i18n-ignore
  'พื้นที่นี้เป็นแบบ Walk-in ไม่ต้องเลือกที่นั่ง': 'This is a walk-in area; no seat to pick', // i18n-ignore
  'พื้นที่นี้ไม่มีที่นั่งตามหมายเลข (ห้องประชุมหรือ Walk-in ใช้ความจุ)': 'This area has no numbered seats (meeting rooms and walk-in use capacity)', // i18n-ignore
  'พื้นที่อื่น': 'Other spaces', // i18n-ignore
  'พื้นที่อ่านหนังสือ KMUTT บางมด': 'KMUTT Bang Mod study spaces', // i18n-ignore
  'พื้นที่เจ้าหน้าที่': 'Staff workspace', // i18n-ignore
  'พื้นที่เต็มในช่วงเวลานี้': 'This area is full at this time', // i18n-ignore
  'พื้นที่แบบ Hybrid ต้องมีที่นั่งตามหมายเลขหรือโซน Walk-in อย่างน้อย 1 ที่': 'A hybrid area needs at least 1 numbered seat or walk-in zone', // i18n-ignore
  'พื้นที่แบบจองระบุที่นั่งต้องมีที่นั่งอย่างน้อย 1 ที่': 'A fixed-seat area needs at least 1 seat', // i18n-ignore
  'พื้นที่แบบจองระบุที่นั่งมีได้เฉพาะโซนที่นั่งตามหมายเลข เปลี่ยนเป็น Hybrid ก่อน': 'A fixed-seat area can only have numbered-seat zones. Switch it to Hybrid first', // i18n-ignore
  'พุธ': 'Wednesday', // i18n-ignore
  'พูดคุยได้ด้วยเสียงเบา': 'Low-volume discussion allowed', // i18n-ignore
  'พ็อดเก็บเสียง': 'Soundproof pod', // i18n-ignore
  'ฟอร์มพื้นฐาน': 'Basic form', // i18n-ignore
  'ภาพรวม': 'Overview', // i18n-ignore
  'ภาพรวมพื้นที่': 'Space overview', // i18n-ignore
  'ภาพรวมพื้นที่สด': 'Live overview', // i18n-ignore
  'ภาพสถานที่': 'Photos of the place', // i18n-ignore
  'มอนิเตอร์จะแสดงจำนวนที่ใช้ เช่น 42/100': 'The monitor shows how many places are used, e.g. 42/100', // i18n-ignore
  'มากี่คน?': 'How many came?', // i18n-ignore
  'มีการจอง {0} รายการที่จะอยู่นอกเวลาเปิด ตรวจสอบรายการแล้วยืนยันอีกครั้ง': '{0} {0|booking|bookings} would fall outside opening hours. Review the list and confirm again', // i18n-ignore
  'มีการจอง {0} รายการในวันนี้ที่จะอยู่นอกเวลาเปิด': '{0} {0|booking|bookings} today would fall outside opening hours', // i18n-ignore
  'มีการจอง {0} รายการในอาคารที่เลือก ตรวจสอบแล้วยืนยันอีกครั้ง': '{0} {0|booking|bookings} in the selected buildings. Review and confirm again', // i18n-ignore
  'มีการจอง {0} รายการได้รับผลกระทบ': '{0} {0|booking|bookings} affected', // i18n-ignore
  'มีการใช้งาน': 'In use', // i18n-ignore
  'มีทั้งโซนที่นั่งตามหมายเลขและโซน Walk-in ที่มีความจุของตัวเอง': 'Has both numbered-seat zones and walk-in zones with their own capacity', // i18n-ignore
  'มีนักศึกษาจองไว้แล้ว': 'Students have already booked', // i18n-ignore
  'มีบัญชีแล้ว?{0}': 'Already have an account?{0}', // i18n-ignore
  'มีปลั๊ก': 'Has outlet', // i18n-ignore
  'มีรหัสที่นั่งนี้แล้ว': 'That seat code already exists', // i18n-ignore
  'มีรายการนี้แล้ว': 'Already added', // i18n-ignore
  'มีอาคารชื่อนี้แล้ว': 'A building with this name already exists', // i18n-ignore
  'มีโซนชื่อนี้ในพื้นที่นี้แล้ว': 'A zone with this name already exists in this area', // i18n-ignore
  'ยกเลิก': 'Cancel', // i18n-ignore
  'ยกเลิกกระชั้นชิด': 'Late cancel', // i18n-ignore
  'ยกเลิกกระชั้นชิด · {0}': 'Late cancel · {0}', // i18n-ignore
  'ยกเลิกการจอง': 'Cancel booking', // i18n-ignore
  'ยกเลิกการจองที่ได้รับผลกระทบทันที (ไม่หักคะแนนผู้จอง)': 'Cancel the affected bookings now (no points deducted from bookers)', // i18n-ignore
  'ยกเลิกการจองนี้?': 'Cancel this booking?', // i18n-ignore
  'ยกเลิกการจองเหล่านี้ทันที (ไม่หักคะแนนผู้จอง)': 'Cancel these bookings now (no points deducted from bookers)', // i18n-ignore
  'ยกเลิกการแก้ไข': 'Discard changes', // i18n-ignore
  'ยกเลิกภายใน {0} นาทีก่อนเริ่มรอบ = ยกเลิกกระชั้นชิด ({1} คะแนน)': 'Cancelling within {0} min of the start counts as a late cancel ({1} pts)', // i18n-ignore
  'ยกเลิกรายการนี้ไม่ได้': 'This booking can\'t be cancelled', // i18n-ignore
  'ยกเลิกแล้ว': 'Cancelled', // i18n-ignore
  'ยกเลิกได้เฉพาะรายการที่ยังไม่เช็กอิน': 'Only bookings not yet checked in can be cancelled', // i18n-ignore
  'ยังมีการจองที่ใช้งานอยู่ {0} รายการในอาคารนี้ ยกเลิกหรือรอให้จบก่อนจึงลบได้': '{0} active bookings remain in this building. Cancel them or wait for them to end before deleting', // i18n-ignore
  'ยังมีการจองที่ใช้งานอยู่ ยกเลิกหรือรอให้จบก่อนจึงลบได้': 'Active bookings remain. Cancel them or wait for them to end before deleting', // i18n-ignore
  'ยังมีการจองที่ใช้งานอยู่หรือกำลังจะมาถึง เปลี่ยนรูปแบบที่นั่งได้เมื่อไม่มีการจองค้าง': 'There are active or upcoming bookings. The seating mode can change once none are pending', // i18n-ignore
  'ยังเช็กอินไม่ได้': 'Can\'t check in yet', // i18n-ignore
  'ยังไม่ถึงเวลาเช็กอิน · เปิดให้เช็กอิน {0} น.': 'Not time to check in yet · check-in opens at {0}', // i18n-ignore
  'ยังไม่ถึงเวลาเช็กอิน หรือหมดช่วงเวลาแล้ว': 'Not time to check in yet, or the window has closed', // i18n-ignore
  'ยังไม่มีการเปลี่ยนแปลง': 'No changes yet', // i18n-ignore
  'ยังไม่มีการแก้ไข · ระบบใช้ค่าเริ่มต้น': 'No changes yet · using the defaults', // i18n-ignore
  'ยังไม่มีกำหนดเปิด': 'No opening scheduled', // i18n-ignore
  'ยังไม่มีข้อมูลพื้นที่': 'No space data yet', // i18n-ignore
  'ยังไม่มีที่นั่งในพื้นที่นี้': 'No seats in this area yet', // i18n-ignore
  'ยังไม่มีบัญชี?{0}': 'No account yet?{0}', // i18n-ignore
  'ยังไม่มีบัตรผ่านที่ใช้งาน': 'No active pass yet', // i18n-ignore
  'ยังไม่มีประวัติการจอง': 'No booking history yet', // i18n-ignore
  'ยังไม่มีพื้นที่': 'No spaces yet', // i18n-ignore
  'ยังไม่มีรายการ คะแนนจะเปลี่ยนเมื่อใช้งานครบรอบ ไม่มาตามนัด หรือยกเลิกกระชั้นชิด': 'Nothing yet. The score changes when a session is completed, missed, or cancelled late', // i18n-ignore
  'ยังไม่มีรูป{0}': 'No photo yet · {0}', // i18n-ignore
  'ยังไม่มีอาคาร': 'No buildings yet', // i18n-ignore
  'ยังไม่มีเจ้าหน้าที่': 'No staff yet', // i18n-ignore
  'ยังไม่มีโซน ผู้ใช้จองตามความจุรวมของพื้นที่': 'No zones yet; people book against the area\'s total capacity', // i18n-ignore
  'ยังไม่มีโซน ผู้ใช้จะเห็นทั้งพื้นที่เป็นโซนเดียว': 'No zones yet; people see the whole area as one zone', // i18n-ignore
  'ยังไม่มีโซน เพิ่มโซน Walk-in อย่างน้อย 1 โซนเพื่อให้ผู้ใช้เลือกเข้าแบบ Walk-in ได้': 'No zones yet. Add at least 1 walk-in zone so people can walk in', // i18n-ignore
  'ยังไม่เคยเข้าสู่ระบบ · ได้สิทธิ์ทันทีเมื่อเข้าครั้งแรก': 'Hasn\'t signed in yet · gets access on first sign-in', // i18n-ignore
  'ยังไม่แน่ใจว่าไปที่ไหนดี?': 'Not sure where to go?', // i18n-ignore
  'ยังไม่ได้ตรวจ': 'Not checked', // i18n-ignore
  'ยังไม่ได้ปักหมุด · คลิกบนแผนที่ตรงตำแหน่งอาคาร (หมุดนี้คือหมุดที่นักศึกษาเห็นในหน้าแรก)': 'Not pinned yet · click the map where the building is (students see this pin on the home page)', // i18n-ignore
  'ยังไม่ได้อนุญาตให้ใช้กล้อง · เปิดสิทธิ์กล้องในการตั้งค่าเบราว์เซอร์แล้วลองใหม่': 'Camera access not allowed · allow the camera in your browser settings and try again', // i18n-ignore
  'ยังไม่ได้เลือกวันและเวลา': 'No date and time chosen yet', // i18n-ignore
  'ยาวเกิน 80 ตัวอักษร': 'Over 80 characters', // i18n-ignore
  'ยืนยัน': 'Confirm', // i18n-ignore
  'ยืนยัน ที่นั่งว่างจริง': 'Confirm seat is free', // i18n-ignore
  'ยืนยันการจอง': 'Confirm booking', // i18n-ignore
  'ยืนยันรหัสและตั้งรหัสผ่านใหม่': 'Verify code and set new password', // i18n-ignore
  'ยืนยันรหัสไม่สำเร็จ': 'Couldn\'t verify the code', // i18n-ignore
  'ยืนยันว่าคุณอยู่ที่ที่นั่ง {0} และไม่มีผู้ใช้งานหรือของวางทิ้งไว้': 'Confirm you\'re at seat {0} and it has no one using it and nothing left on it', // i18n-ignore
  'ยืนยันอีเมล': 'Verify email', // i18n-ignore
  'ยืนยันอีเมลก่อนเข้าสู่ระบบ สมัครด้วยอีเมลนี้อีกครั้งเพื่อรับรหัสยืนยัน': 'Verify your email before signing in. Sign up with this email again to get a code', // i18n-ignore
  'ยืนยันเช็กอิน {0} คน': 'Confirm check-in of {0} {0|person|people}', // i18n-ignore
  'ยืนยันและสร้าง QR': 'Confirm and create QR', // i18n-ignore
  'ยืนยันและสร้างบัญชี': 'Confirm and create account', // i18n-ignore
  'ยืนยันแล้ว': 'Confirmed', // i18n-ignore
  'ยืนยันแล้วได้ห้องทันที ไม่ต้องรอเพื่อนเข้าร่วม รองรับได้สูงสุด {0} คน': 'Confirmed rooms are yours right away, no need to wait for friends; up to {0} {0|person|people}', // i18n-ignore
  'ย้อนกลับ': 'Back', // i18n-ignore
  'ย้าย {0} ไป {1}': 'Move {0} to {1}', // i18n-ignore
  'รวม': 'Total', // i18n-ignore
  'รวม {0} ที่ · ตามหมายเลข {1} · นั่งอิสระ {2}': '{0} {0|place|places} in total · {1} numbered · {2} free seating', // i18n-ignore
  'รวมที่นั่งตามหมายเลขและความจุโซน Walk-in ด้านล่าง': 'Total of numbered seats and walk-in zone capacity below', // i18n-ignore
  'รหัส {0} ซ้ำกับ {1}': 'Code {0} duplicates {1}', // i18n-ignore
  'รหัส {0} ใช้ได้เฉพาะ A–Z, 0–9, - ไม่เกิน 12 ตัว': 'Code {0} may only use A–Z, 0–9 and -, up to 12 characters', // i18n-ignore
  'รหัสการจอง': 'Booking code', // i18n-ignore
  'รหัสการจองหรือรหัสเช็กอิน': 'Booking code or check-in code', // i18n-ignore
  'รหัสที่นั่ง "{0}" ไม่ถูกต้อง (ใช้ A–Z, 0–9, - ไม่เกิน 12 ตัว)': 'Invalid seat code "{0}" (use A–Z, 0–9 and -, up to 12 characters)', // i18n-ignore
  'รหัสที่นั่ง {0} ซ้ำกันระหว่างโซน เปลี่ยนอักษรนำหรือเลขเริ่ม': 'Seat code {0} is used in more than one zone. Change the prefix or starting number', // i18n-ignore
  'รหัสนำหน้า': 'Prefix', // i18n-ignore
  'รหัสนำหน้าที่นั่ง': 'Seat code prefix', // i18n-ignore
  'รหัสผ่าน': 'Password', // i18n-ignore
  'รหัสผ่านต้องมีอย่างน้อย {0} ตัวอักษร': 'Password must be at least {0} characters', // i18n-ignore
  'รหัสผ่านยาวเกินไป': 'Password is too long', // i18n-ignore
  'รหัสผ่านใหม่': 'New password', // i18n-ignore
  'รหัสผ่านใหม่ต้องมีอย่างน้อย {0} ตัวอักษร': 'New password must be at least {0} characters', // i18n-ignore
  'รหัสยืนยัน 6 หลัก': '6-digit verification code', // i18n-ignore
  'รหัสหมดอายุแล้ว กรุณาขอรหัสใหม่': 'The code has expired. Please request a new one', // i18n-ignore
  'รหัสหมดอายุแล้ว ขอรหัสใหม่ด้านล่าง': 'The code has expired. Request a new one below', // i18n-ignore
  'รหัสหมดอายุใน {0}': 'Code expires in {0}', // i18n-ignore
  'รหัสใต้ QR': 'Code under the QR', // i18n-ignore
  'รหัสไม่ถูกต้อง · พิมพ์รหัส BK- ที่อยู่ใต้ QR ในบัตรผ่าน': 'Invalid code · type the BK- code under the QR in your pass', // i18n-ignore
  'รหัสไม่ถูกต้อง เหลืออีก {0} ครั้ง': 'Invalid code, {0} {0|attempt|attempts} left', // i18n-ignore
  'รองรับเฉพาะไฟล์ JPG, PNG หรือ WebP': 'Only JPG, PNG or WebP files are supported', // i18n-ignore
  'รองรับได้สูงสุด {0} คน': 'Up to {0} {0|person|people}', // i18n-ignore
  'รอบจบระหว่างพัก ไม่มีการหักคะแนน': 'The session ended during a Break; no points deducted', // i18n-ignore
  'รอบนี้จบแล้ว': 'This session has ended', // i18n-ignore
  'รอบนี้จบใน': 'This session ends in', // i18n-ignore
  'รอสมาชิก {0}/{1} คน': 'Waiting for members {0}/{1}', // i18n-ignore
  'รอสมาชิกเข้าร่วม': 'Waiting for members to join', // i18n-ignore
  'รอเช็กอิน {0}': 'Awaiting check-in {0}', // i18n-ignore
  'ระงับ': 'Suspend', // i18n-ignore
  'ระบบกำลังปล่อยที่นั่ง': 'Releasing the seat', // i18n-ignore
  'ระบบกำลังเตรียมฐานข้อมูล กรุณาลองใหม่อีกครั้งในอีกสักครู่': 'The system is preparing the database. Please try again in a moment', // i18n-ignore
  'ระบบคะแนนเครดิต': 'Credit score system', // i18n-ignore
  'ระบบคะแนนเครดิตปิดอยู่': 'Credit scores are off', // i18n-ignore
  'ระบบจะจอง {0} รอบต่อเนื่อง ({1}) ในที่นั่งเดียวกัน · เช็กอินครั้งเดียวที่รอบแรก': '{0} consecutive sessions ({1}) will be booked on the same seat · check in once at the first session', // i18n-ignore
  'ระบบปล่อยที่นั่งคืนแล้ว': 'Seat released by the system', // i18n-ignore
  'ระบบปล่อยที่นั่งวันนี้': 'Seats released by the system today', // i18n-ignore
  'ระบบปล่อยที่นั่งให้จองใหม่แล้ว · การยืนยันนำออกจากคิวตรวจ': 'Seat released for new bookings · removed from the check queue', // i18n-ignore
  'ระบุตำแหน่งไม่สำเร็จ': 'Couldn\'t get your location', // i18n-ignore
  'ระยะเวลาด่วน': 'Quick durations', // i18n-ignore
  'รับสมาชิกได้ถึง': 'Accepts members for up to', // i18n-ignore
  'รายการจอง': 'Bookings', // i18n-ignore
  'รายการนี้สิ้นสุดแล้ว': 'This booking has ended', // i18n-ignore
  'รายการนี้เช็กอินแล้ว': 'This booking is already checked in', // i18n-ignore
  'รายการอาคาร เวลาเปิด–ปิด และความหนาแน่น': 'Buildings, opening hours and occupancy', // i18n-ignore
  'รายการเหล่านี้จะอยู่นอกเวลาเปิดหลังบันทึก นักศึกษาจะเข้าใช้พื้นที่ไม่ได้ตามที่จองไว้': 'These bookings will fall outside opening hours after saving. Students won\'t be able to use the space as booked', // i18n-ignore
  'รายชั่วโมง': 'Hourly', // i18n-ignore
  'รายละเอียด': 'Details', // i18n-ignore
  'ริมหน้าต่าง': 'By the window', // i18n-ignore
  'รีเซ็ตเป็น 08:00–20:00': 'Reset to 08:00–20:00', // i18n-ignore
  'รูป{0}': '{0} photo', // i18n-ignore
  'รูปพื้นที่': 'Space photo', // i18n-ignore
  'รูปอาคาร': 'Building photo', // i18n-ignore
  'รูปแบบของ {0}': 'Layout of {0}', // i18n-ignore
  'รูปแบบที่นั่ง': 'Seating mode', // i18n-ignore
  'รูปแบบที่นั่ง · Seating mode': 'Seating mode', // i18n-ignore
  'รูปแบบที่นั่งไม่ถูกต้อง (FIXED_SEAT, FREE_SEATING หรือ HYBRID)': 'Invalid seating mode (FIXED_SEAT, FREE_SEATING or HYBRID)', // i18n-ignore
  'รูปแบบวัน{0}': 'Day format{0}', // i18n-ignore
  'รูปแบบวันไม่ถูกต้อง': 'Invalid day format', // i18n-ignore
  'รูปแบบโซนใหม่': 'New zone type', // i18n-ignore
  'รูปแบบโซนไม่ถูกต้อง (FIXED_SEAT หรือ FREE_SEATING)': 'Invalid zone type (FIXED_SEAT or FREE_SEATING)', // i18n-ignore
  'ลง': 'Down', // i18n-ignore
  'ลงชื่อไว้': 'Signed up', // i18n-ignore
  'ลดจำนวน': 'Decrease', // i18n-ignore
  'ลบ': 'Delete', // i18n-ignore
  'ลบ {0}': 'Delete {0}', // i18n-ignore
  'ลบ {0} แล้ว': 'Deleted {0}', // i18n-ignore
  'ลบ {0}?': 'Delete {0}?', // i18n-ignore
  'ลบ{0}แล้ว{1}': 'Deleted {0}{1}', // i18n-ignore
  'ลบที่นั่ง {0}': 'Delete seat {0}', // i18n-ignore
  'ลบพื้นที่': 'Delete area', // i18n-ignore
  'ลบพื้นที่นี้': 'Delete this area', // i18n-ignore
  'ลบพื้นที่แล้ว': 'Area deleted', // i18n-ignore
  'ลบรูป': 'Remove photo', // i18n-ignore
  'ลบรูป{0}?': 'Remove {0} photo?', // i18n-ignore
  'ลบวันพิเศษ ใช้ตารางปกติ': 'Remove special date and use the regular schedule', // i18n-ignore
  'ลบสิทธิ์ของตัวเองไม่ได้': 'You can\'t remove your own access', // i18n-ignore
  'ลบอาคาร': 'Delete building', // i18n-ignore
  'ลบโซน': 'Delete zone', // i18n-ignore
  'ลบโซนแล้ว': 'Zone deleted', // i18n-ignore
  'ลองจิจูด': 'Longitude', // i18n-ignore
  'ลองลดตัวกรองหรือค้นหาด้วยชื่ออาคาร': 'Try fewer filters or search by building name', // i18n-ignore
  'ลองอีกครั้ง': 'Try again', // i18n-ignore
  'ลองเปิดกล้องอีกครั้ง': 'Try turning the camera on again', // i18n-ignore
  'ลองเลือกรอบถัดไปในหน้าจองที่นั่ง': 'Try the next session on the booking page', // i18n-ignore
  'ละติจูด': 'Latitude', // i18n-ignore
  'ลากเพื่อย้ายหมุด': 'Drag to move the pin', // i18n-ignore
  'ลำดับ': 'Order', // i18n-ignore
  'ลิงก์อาจไม่ถูกต้องหรือหน้านี้ถูกย้ายไปแล้ว': 'The link may be wrong or this page has moved', // i18n-ignore
  'ลิงก์เชิญ': 'Invite link', // i18n-ignore
  'ลิงก์เชิญหมดอายุแล้ว': 'The invite link has expired', // i18n-ignore
  'ลิงก์เชิญไม่ถูกต้องหรือหมดอายุแล้ว': 'The invite link is invalid or has expired', // i18n-ignore
  'ลืมรหัสผ่าน': 'Forgot password', // i18n-ignore
  'ลืมรหัสผ่าน?': 'Forgot password?', // i18n-ignore
  'ล็อกห้องแล้วชวนเพื่อนสแกน QR เข้าร่วม (จำนวนขั้นต่ำตามที่แต่ละห้องกำหนด)': 'Lock the room, then have friends scan the QR to join (minimum size set per room)', // i18n-ignore
  'ล็อกห้องไว้ให้แล้ว ชวนเพื่อนสแกน QR ให้ครบก่อนหมดเวลา': 'The room is locked for you. Have friends scan the QR before time runs out', // i18n-ignore
  'ล็อกเกอร์': 'Lockers', // i18n-ignore
  'ล้างคำค้นหา': 'Clear search', // i18n-ignore
  'ล้างตัวกรอง': 'Clear filters', // i18n-ignore
  'ล้างตัวกรองทั้งหมด': 'Clear all filters', // i18n-ignore
  'ล้างที่เลือก': 'Clear selection', // i18n-ignore
  'วัน': 'Day', // i18n-ignore
  'วัน{0}': '{0}', // i18n-ignore
  'วัน{0}: {1}': '{0}: {1}', // i18n-ignore
  'วันที่': 'Date', // i18n-ignore
  'วันที่หรือช่วงเวลาไม่ถูกต้อง': 'Invalid date or time range', // i18n-ignore
  'วันที่ไม่ถูกต้อง': 'Invalid date', // i18n-ignore
  'วันนี้': 'Today', // i18n-ignore
  'วันละ 1 ครั้ง': 'Once a day', // i18n-ignore
  'วันหยุดมหาวิทยาลัย': 'University holiday', // i18n-ignore
  'วันหยุดราชการ': 'Public holiday', // i18n-ignore
  'วันและเวลา': 'Date and time', // i18n-ignore
  'วาง QR ให้อยู่ในกรอบ': 'Keep the QR inside the frame', // i18n-ignore
  'วิธีสร้างพื้นที่': 'How to create an area', // i18n-ignore
  'วิธีเลือกเวลา': 'How to choose a time', // i18n-ignore
  'วิธีใช้งานใน 3 ขั้น': 'How it works in 3 steps', // i18n-ignore
  'ว่าง': 'Free', // i18n-ignore
  'ว่าง < 50%': 'Free < 50%', // i18n-ignore
  'ว่าง {0}': '{0} free', // i18n-ignore
  'ว่าง {0} จาก {1} ที่': '{0} of {1} {1|place|places} free', // i18n-ignore
  'ว่าง {0} จาก {1} ที่นั่ง': '{0} of {1} {1|seat|seats} free', // i18n-ignore
  'ว่าง {0} ที่ในโซนนี้': '{0} {0|place|places} free in this zone', // i18n-ignore
  'ว่าง {0}/{1} ที่': '{0}/{1} {1|place|places} free', // i18n-ignore
  'ว่าง • 32%': 'Free • 32%', // i18n-ignore
  'ว่างที่สุดตอนนี้': 'Quietest right now', // i18n-ignore
  'ว่างมากที่สุด': 'Most available', // i18n-ignore
  'ว่างอยู่': 'Available', // i18n-ignore
  'ศ.': 'Fri', // i18n-ignore
  'ศุกร์': 'Friday', // i18n-ignore
  'ส.': 'Sat', // i18n-ignore
  'สดจากระบบจอง · อัปเดตทุก 20 วินาที{0}': 'Live from bookings · updates every 20 seconds{0}', // i18n-ignore
  'สถานที่': 'Location', // i18n-ignore
  'สถานะจากการจองจริง รอบ {0} น. · อัปเดตทุก {1} วินาที': 'Status from real bookings, {0} session · updates every {1} seconds', // i18n-ignore
  'สถานะจากการจองจริงของชั่วโมงนี้': 'Status from real bookings this hour', // i18n-ignore
  'สถานะวันนี้': 'Today\'s status', // i18n-ignore
  'สถานะวันพิเศษไม่ถูกต้อง': 'Invalid special-date status', // i18n-ignore
  'สถิติ': 'Stats', // i18n-ignore
  'สถิติการใช้งาน': 'Usage analytics', // i18n-ignore
  'สมัครสมาชิก': 'Sign up', // i18n-ignore
  'สมัครได้เฉพาะอีเมล @{0} เท่านั้น': 'Only @{0} emails can sign up', // i18n-ignore
  'สมาชิก': 'Members', // i18n-ignore
  'สมาชิกขั้นต่ำ (คน)': 'Minimum members (people)', // i18n-ignore
  'สมาชิกขั้นต่ำห้องประชุม (ค่าเริ่มต้น)': 'Meeting room minimum members (default)', // i18n-ignore
  'สมาชิกเข้าร่วมแล้ว {0}/{1} คน · ให้เพื่อนสแกน QR เชิญในบัตรผ่านให้ครบก่อน': '{0}/{1} {1|member|members} joined · have friends scan the invite QR in your pass first', // i18n-ignore
  'สมาชิกไม่ครบ {0} คนภายในเวลาที่กำหนด ห้องถูกปล่อยคืนแล้ว': 'Fewer than {0} {0|member|members} joined in time; the room has been released', // i18n-ignore
  'สมาชิกไม่ครบ: ต้องมีอย่างน้อย {0} คน': 'Not enough members: at least {0} needed', // i18n-ignore
  'สมาชิกไม่ครบ: ต้องมีอย่างน้อย {0} คน (มา {1} คน)': 'Not enough members: at least {0} needed ({1} came)', // i18n-ignore
  'สรุปสถานะที่นั่ง': 'Seat status summary', // i18n-ignore
  'สร้างห้องประชุมกลุ่ม': 'Create a group meeting room', // i18n-ignore
  'สัปดาห์สอบ': 'Exam week', // i18n-ignore
  'สัปดาห์สอบ 24/7': 'Exam week 24/7', // i18n-ignore
  'สำรวจพื้นที่ทั้งหมด': 'Explore all spaces', // i18n-ignore
  'สำหรับนักศึกษาและบุคลากร KMUTT': 'For KMUTT students and staff', // i18n-ignore
  'สิทธิ์': 'Access', // i18n-ignore
  'สิทธิ์ผู้ดูแลระบบเปลี่ยนจากหน้านี้ไม่ได้': 'Administrator access can\'t be changed on this page', // i18n-ignore
  'สิทธิ์เจ้าหน้าที่': 'Staff access', // i18n-ignore
  'สิ่งอำนวยความสะดวก': 'Facilities', // i18n-ignore
  'สิ้นสุด': 'End', // i18n-ignore
  'สูงสุดต่อคนต่อวัน (ช่วงสอบ)': 'Maximum per person per day (exam period)', // i18n-ignore
  'สเกลสี': 'Color scale', // i18n-ignore
  'สแกน': 'Scan', // i18n-ignore
  'สแกน QR จากบัตรผ่านของผู้จอง นับจำนวนคนที่มาจริง แล้วยืนยันการเช็กอิน': 'Scan the QR in the booker\'s pass, count who actually came, then confirm check-in', // i18n-ignore
  'สแกน QR ที่นั่ง': 'Scan seat QR', // i18n-ignore
  'สแกนรายการถัดไป': 'Scan next', // i18n-ignore
  'สแกนอีกครั้ง': 'Scan again', // i18n-ignore
  'สแกนเช็กอิน': 'Scan check-in', // i18n-ignore
  'สแกนเพื่อกลับเข้าที่นั่ง': 'Scan to return to your seat', // i18n-ignore
  'สแกนเพื่อเช็กอิน': 'Scan to check in', // i18n-ignore
  'สแกนเพื่อเช็กเอาต์': 'Scan to check out', // i18n-ignore
  'สแกนเพื่อเริ่มพัก': 'Scan to start a Break', // i18n-ignore
  'ส่งรหัส 6 หลักไปที่': 'We sent a 6-digit code to', // i18n-ignore
  'ส่งรหัสยืนยัน': 'Send verification code', // i18n-ignore
  'ส่งรหัสใหม่': 'Resend code', // i18n-ignore
  'ส่งรหัสใหม่ใน {0} วิ': 'Resend code in {0}s', // i18n-ignore
  'ส่งรหัสใหม่ไปที่ {0} แล้ว': 'New code sent to {0}', // i18n-ignore
  'ส่งรหัสไปที่อีเมล': 'Send code to email', // i18n-ignore
  'ส่งอีเมลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง': 'Couldn\'t send the email. Please try again', // i18n-ignore
  'หนาแน่น': 'Busy', // i18n-ignore
  'หนาแน่น • 88%': 'Busy • 88%', // i18n-ignore
  'หนาแน่น ≥ 80%': 'Busy ≥ 80%', // i18n-ignore
  'หน้านักศึกษา': 'Student view', // i18n-ignore
  'หน้าปัดเวลา': 'Time dial', // i18n-ignore
  'หน้าหลัก': 'Home', // i18n-ignore
  'หมดอายุ': 'Expired', // i18n-ignore
  'หมดเวลาระหว่างพัก': 'Time ran out during a Break', // i18n-ignore
  'หมดเวลาเช็กอินแล้ว · ปิดไปเมื่อ {0} น.': 'Check-in window has closed · closed at {0}', // i18n-ignore
  'หรือพิมพ์รหัสใต้ QR': 'or type the code under the QR', // i18n-ignore
  'หรือพิมพ์รหัสใต้ QR เช่น BK-2D553DE4': 'Or type the code, e.g. BK-2D553DE4', // i18n-ignore
  'หลังบันทึก:': 'After saving:', // i18n-ignore
  'หลังยืนยัน คุณจะได้ QR ให้เพื่อนสแกนเข้าร่วม สมาชิกต้องครบภายใน {0} นาทีหลังเริ่มรอบ ไม่อย่างนั้นห้องจะถูกปล่อยคืนอัตโนมัติ': 'After you confirm, you get a QR for friends to scan and join. All members must join within {0} minutes of the start, or the room is released automatically', // i18n-ignore
  'หอสมุด': 'Library', // i18n-ignore
  'หันกล้องไปที่ QR ในบัตรผ่านของผู้จอง ห้องประชุมต้องมีสมาชิกมาครบตามจำนวนขั้นต่ำจึงเช็กอินได้': 'Point the camera at the QR in the booker\'s pass. A meeting room needs its minimum members present to check in', // i18n-ignore
  'หาที่นั่งที่ใช่ แล้วกดจองเลย': 'Find the right seat and book it', // i18n-ignore
  'ห้องกลุ่มต้องมีอย่างน้อย {n} คน': 'A group room needs at least {n} people', // i18n-ignore
  'ห้องถูกจองแล้ว': 'The room is already booked', // i18n-ignore
  'ห้องถูกจองแล้วในช่วงเวลานี้': 'The room is already booked at this time', // i18n-ignore
  'ห้องประชุม': 'Meeting room', // i18n-ignore
  'ห้องประชุมกลุ่ม': 'Group meeting room', // i18n-ignore
  'ห้องประชุมกลุ่ม · ชวนเพื่อนด้วย QR': 'Group meeting room · invite friends by QR', // i18n-ignore
  'ห้องประชุมจองได้ครั้งละ 1 ชั่วโมง': 'Meeting rooms can be booked 1 hour at a time', // i18n-ignore
  'ห้องประชุมต้องมีอย่างน้อย {0} คน': 'A meeting room needs at least {0} {0|person|people}', // i18n-ignore
  'ห้องประชุมต้องให้เจ้าหน้าที่สแกน QR เพื่อตรวจจำนวนสมาชิก': 'Meeting rooms need staff to scan the QR to check the member count', // i18n-ignore
  'ห้องประชุมไม่มีโซน': 'Meeting rooms have no zones', // i18n-ignore
  'ห้องว่างในรอบนี้': 'Rooms free in this session', // i18n-ignore
  'ห้องสมุด': 'Library', // i18n-ignore
  'ห้องสมุด · Co-working': 'Library · Co-working', // i18n-ignore
  'ห้องเต็มแล้ว': 'The room is full', // i18n-ignore
  'ห้ามนำอาหารและเครื่องดื่มเข้า': 'No food or drinks allowed', // i18n-ignore
  'อ.': 'Tue', // i18n-ignore
  'อยากได้ที่นั่งแบบไหน?': 'What kind of seat do you want?', // i18n-ignore
  'อย่างน้อย {0} ตัวอักษร': 'At least {0} characters', // i18n-ignore
  'ออกจากระบบ': 'Sign out', // i18n-ignore
  'อักษรนำ': 'Prefix letters', // i18n-ignore
  'อังคาร': 'Tuesday', // i18n-ignore
  'อัตรา No-show': 'No-show rate', // i18n-ignore
  'อัปโหลด': 'Upload', // i18n-ignore
  'อัปโหลดรูป': 'Upload photo', // i18n-ignore
  'อา.': 'Sun', // i18n-ignore
  'อาคาร': 'Building', // i18n-ignore
  'อาคาร พื้นที่อ่านหนังสือ โซน ที่นั่ง และรูปอ้างอิงที่ผู้ใช้เห็นก่อนยืนยันการจอง': 'Buildings, study areas, zones, seats and the reference photos people see before confirming a booking', // i18n-ignore
  'อาคารทั้งหมด': 'All buildings', // i18n-ignore
  'อาคารที่คุณอยู่': 'Your building', // i18n-ignore
  'อาคารเรียนรวม 2': 'Classroom Building 2', // i18n-ignore
  'อาคารและพื้นที่': 'Buildings and spaces', // i18n-ignore
  'อาคารใหม่เปิด 08:00–20:00 ทุกวัน เพิ่มอาคารแล้วตั้งตารางประจำสัปดาห์และวันพิเศษได้ที่ส่วน “เวลาเปิด–ปิด”': 'New buildings open 08:00–20:00 daily. After adding a building, set its weekly schedule and special dates under “Opening hours”', // i18n-ignore
  'อาทิตย์': 'Sunday', // i18n-ignore
  'อีก {0} นาทีหมดเวลา · เช็กเอาต์เพื่อคืนที่นั่ง หรือจองรอบถัดไปต่อ': '{0} min left · check out to free the seat, or book the next session', // i18n-ignore
  'อีเมลของบัญชี': 'Account email', // i18n-ignore
  'อีเมลที่ใส่ไว้ที่นี่เข้าสู่ระบบเป็นเจ้าหน้าที่ สแกน QR เช็กอินและนับจำนวนคนได้ (จัดการพื้นที่ได้เฉพาะผู้ดูแลระบบ)': 'Emails listed here sign in as staff and can scan QR check-ins and count people (only administrators can manage spaces)', // i18n-ignore
  'อีเมลนี้มีบัญชีอยู่แล้ว กรุณาเข้าสู่ระบบ': 'An account with this email already exists. Please sign in', // i18n-ignore
  'อีเมลนี้มีสิทธิ์เจ้าหน้าที่อยู่แล้ว': 'This email already has staff access', // i18n-ignore
  'อีเมลนี้เป็นผู้ดูแลระบบอยู่แล้ว': 'This email is already an administrator', // i18n-ignore
  'อีเมลนี้ได้สิทธิ์จาก STAFF_EMAILS / ADMIN_EMAILS ให้นำออกจากการตั้งค่านั้นแทน': 'This email gets its access from STAFF_EMAILS / ADMIN_EMAILS. Remove it from that setting instead', // i18n-ignore
  'อีเมลมหาวิทยาลัย': 'University email', // i18n-ignore
  'อีเมลหรือรหัสผ่านไม่ถูกต้อง': 'Incorrect email or password', // i18n-ignore
  'อ่านไฟล์รูปนี้ไม่ได้ ลองใช้ไฟล์ JPG หรือ PNG': 'Couldn\'t read this image. Try a JPG or PNG file', // i18n-ignore
  'เกิดข้อผิดพลาดของเซิร์ฟเวอร์ กรุณาลองใหม่อีกครั้ง': 'Server error. Please try again', // i18n-ignore
  'เกินจำนวนที่จองไว้ ({0} คน)': 'More than booked ({0} {0|person|people})', // i18n-ignore
  'เกินจำนวนที่จองไว้: ได้สูงสุด {0} คน (มา {1} คน)': 'More than booked: up to {0} {0|person|people} ({1} came)', // i18n-ignore
  'เกินเวลา / ยึดที่': 'Overtime / seat hogging', // i18n-ignore
  'เก็บ {0} ถาวรแล้ว (มีประวัติการจอง)': 'Archived {0} (it has booking history)', // i18n-ignore
  'เก็บการจองไว้': 'Keep bookings', // i18n-ignore
  'เก็บพื้นที่ถาวรแล้ว (มีประวัติการจอง)': 'Area archived (it has booking history)', // i18n-ignore
  'เข้าร่วมกลุ่ม': 'Join group', // i18n-ignore
  'เข้าร่วมกลุ่มแล้ว': 'Joined the group', // i18n-ignore
  'เข้าร่วมกลุ่มไม่ได้': 'Couldn\'t join the group', // i18n-ignore
  'เข้าร่วมแล้ว — สมาชิกครบ การจองได้รับการยืนยัน!': 'Joined — the group is complete and the booking is confirmed!', // i18n-ignore
  'เข้าสู่ระบบ': 'Sign in', // i18n-ignore
  'เข้าสู่ระบบได้เฉพาะอีเมล @mail.kmutt.ac.th เท่านั้น': 'Only @mail.kmutt.ac.th emails can sign in', // i18n-ignore
  'เข้าสู่ระบบได้เฉพาะอีเมล @{0} เท่านั้น': 'Only @{0} emails can sign in', // i18n-ignore
  'เข้าใช้ในชื่อ {0}': 'Signed in as {0}', // i18n-ignore
  'เครดิต': 'Credit', // i18n-ignore
  'เครื่องปรับอากาศ': 'Air conditioning', // i18n-ignore
  'เคลียร์ครบแล้ว': 'All cleared', // i18n-ignore
  'เจ้าหน้าที่': 'Staff', // i18n-ignore
  'เจ้าหน้าที่ · สแกนเช็กอินและดูแลพื้นที่': 'Staff · scans check-ins and looks after spaces', // i18n-ignore
  'เฉพาะผู้จองเท่านั้น': 'Booker only', // i18n-ignore
  'เฉพาะผู้จองเท่านั้นที่ยกเลิกได้': 'Only the booker can cancel', // i18n-ignore
  'เฉพาะผู้ดูแลระบบ': 'Administrators only', // i18n-ignore
  'เฉพาะผู้ดูแลระบบเท่านั้น': 'Administrators only', // i18n-ignore
  'เฉพาะอีเมล @{0} · ถ้าบัญชีนี้เคยเข้าระบบแล้ว สิทธิ์มีผลทันที': 'Only @{0} emails · if this account has signed in before, access applies right away', // i18n-ignore
  'เฉพาะเจ้าหน้าที่': 'Staff only', // i18n-ignore
  'เฉพาะเจ้าหน้าที่เท่านั้น': 'Staff only', // i18n-ignore
  'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ': 'Couldn\'t connect to the server', // i18n-ignore
  'เช็กว่าอาคารไหนยังว่างก่อนออกเดิน': 'See which buildings are free before you head out', // i18n-ignore
  'เช็กอิน': 'Check in', // i18n-ignore
  'เช็กอิน พัก และเช็กเอาต์': 'Check in, Break and check out', // i18n-ignore
  'เช็กอินด้วย QR CODE': 'Check in with QR CODE', // i18n-ignore
  'เช็กอินด้วย QR เมื่อถึงเวลา ออกไปพักได้ด้วย Break Pass ห้องประชุมชวนเพื่อนสแกนเข้าร่วม': 'Check in with QR on time, step out with a Break Pass, and invite friends to meeting rooms by QR', // i18n-ignore
  'เช็กอินตามเวลา และใช้ Break Pass': 'Check in on time and use the Break Pass', // i18n-ignore
  'เช็กอินภายใน': 'Check in within', // i18n-ignore
  'เช็กอินภายใน {0} นาที และใช้ Break Pass{1}': 'Check in within {0} min and use the Break Pass{1}', // i18n-ignore
  'เช็กอินภายใน {0} นาทีหลังเริ่มรอบ ไม่เช็กอิน = No-show': 'Check in within {0} min of the start; no check-in = No-show', // i18n-ignore
  'เช็กอินภายใน {grace} นาทีหลังเริ่มรอบ': 'Check in within {grace} min of the start', // i18n-ignore
  'เช็กอินสำเร็จ': 'Checked in', // i18n-ignore
  'เช็กอินเมื่อ': 'Checked in at', // i18n-ignore
  'เช็กอินและพัก': 'Check-in and Breaks', // i18n-ignore
  'เช็กอินและใช้ให้คุ้ม': 'Check in and make the most of it', // i18n-ignore
  'เช็กอินแล้ว': 'Checked in', // i18n-ignore
  'เช็กอินได้ก่อนเวลาเริ่มไม่เกิน {0} นาที': 'You can check in up to {0} min before the start', // i18n-ignore
  'เช็กอินได้ตั้งแต่ {0} นาทีก่อนเริ่มถึง {1} นาทีหลังเริ่ม': 'Check in from {0} min before to {1} min after the start', // i18n-ignore
  'เช็กอินได้ตั้งแต่ {0} นาทีก่อนเริ่มรอบ': 'Check in from {0} min before the session', // i18n-ignore
  'เช็กอินได้ถึงหลังเริ่มรอบ': 'Check in until after the session starts', // i18n-ignore
  'เช็กอินได้เฉพาะรายการที่ยืนยันแล้ว': 'Only confirmed bookings can check in', // i18n-ignore
  'เช็กอินได้เฉพาะรายการที่รอเช็กอิน': 'Only bookings awaiting check-in can check in', // i18n-ignore
  'เช็กเอาต์': 'Check out', // i18n-ignore
  'เช็กเอาต์เมื่อ': 'Checked out at', // i18n-ignore
  'เช็กเอาต์แล้ว': 'Checked out', // i18n-ignore
  'เช็กเอาต์ได้เมื่อกำลังใช้งานอยู่เท่านั้น': 'You can only check out while in use', // i18n-ignore
  'เช่น ทางเข้า จุดสังเกต เวลาเปิดปิด แสดงให้ผู้ใช้เห็นก่อนยืนยันการจอง': 'E.g. entrance, landmarks, opening times; shown to people before they confirm a booking', // i18n-ignore
  'เช่น วันหยุดราชการ': 'E.g. public holiday', // i18n-ignore
  'เช่น ไฟฟ้าขัดข้อง · ปิดซ่อมระบบปรับอากาศ': 'E.g. power outage · air conditioning repairs', // i18n-ignore
  'เดือนก่อนหน้า': 'Previous month', // i18n-ignore
  'เดือนถัดไป': 'Next month', // i18n-ignore
  'เตรียมพร้อมก่อนออกเดินทาง': 'Get ready before you go', // i18n-ignore
  'เต็ม': 'Full', // i18n-ignore
  'เต็มตอนนี้ · ดูรอบอื่น': 'Full now · see other sessions', // i18n-ignore
  'เท่ากับจำนวนที่นั่งด้านล่าง': 'Equals the number of seats below', // i18n-ignore
  'เบราว์เซอร์นี้ไม่รองรับตำแหน่ง': 'This browser doesn\'t support location', // i18n-ignore
  'เปลี่ยน': 'Change', // i18n-ignore
  'เปลี่ยนจาก {0} เป็น {1}': 'Changed from {0} to {1}', // i18n-ignore
  'เปลี่ยนภายหลังไม่ได้': 'Can\'t be changed later', // i18n-ignore
  'เปลี่ยนรูป': 'Change photo', // i18n-ignore
  'เปลี่ยนอีเมล': 'Change email', // i18n-ignore
  'เปลี่ยนเป็น{0}แล้ว': 'Changed to {0}', // i18n-ignore
  'เปิด': 'Open', // i18n-ignore
  'เปิด 24 ชม.': 'Open 24 hrs', // i18n-ignore
  'เปิด QR เชิญ': 'Open invite QR', // i18n-ignore
  'เปิด{0} {1} น.': 'Opens {0} {1}', // i18n-ignore
  'เปิดกล้อง': 'Turn camera on', // i18n-ignore
  'เปิดกล้องไม่สำเร็จ': 'Couldn\'t turn the camera on', // i18n-ignore
  'เปิดกล้องไม่ได้': 'Can\'t turn the camera on', // i18n-ignore
  'เปิดตลอด 00:00–24:00': 'Open all day 00:00–24:00', // i18n-ignore
  'เปิดอยู่': 'Open', // i18n-ignore
  'เปิดอยู่: หักคะแนนเมื่อ No-show ยกเลิกกระชั้นชิด หรือพักเกินเวลา คะแนนต่ำกว่า {0} จองได้วันละ 1 ครั้ง ต่ำกว่า {1} งดจอง {2} วัน': 'On: points are deducted for No-shows, late cancels and Break overruns. Below {0}, 1 booking per day; below {1}, no bookings for {2} {2|day|days}', // i18n-ignore
  'เปิดเช็กอิน {0} น.': 'Check-in opens {0}', // i18n-ignore
  'เปิดเช็กอินใน': 'Check-in opens in', // i18n-ignore
  'เปิดโหมดช่วงสอบ': 'Turn on exam mode', // i18n-ignore
  'เปิดให้จอง {0}–{1} · ลากหมุด S/E บนหน้าปัด หรือใช้ปุ่มลูกศรทีละ {2} นาที': 'Bookable {0}–{1} · drag the S/E handles on the dial, or use the arrow keys in {2}-min steps', // i18n-ignore
  'เปิดให้บริการ': 'Open', // i18n-ignore
  'เปิดให้บริการอีกครั้ง': 'Reopen', // i18n-ignore
  'เพิ่ม': 'Add', // i18n-ignore
  'เพิ่ม{0}เอง': 'Add {0} yourself', // i18n-ignore
  'เพิ่มจากหน้านี้': 'Add from this page', // i18n-ignore
  'เพิ่มจำนวน': 'Increase', // i18n-ignore
  'เพิ่มที่นั่งหรือโซน Walk-in ได้ที่หน้าจัดการพื้นที่': 'Add seats or walk-in zones on the Manage spaces page', // i18n-ignore
  'เพิ่มที่นั่งแล้ว': 'Seat added', // i18n-ignore
  'เพิ่มพื้นที่': 'Add area', // i18n-ignore
  'เพิ่มพื้นที่อ่านหนังสือ': 'Add study area', // i18n-ignore
  'เพิ่มพื้นที่อ่านหนังสือหรือ Co-working ได้ที่หน้าจัดการพื้นที่': 'Add study or co-working areas on the Manage spaces page', // i18n-ignore
  'เพิ่มพื้นที่แล้ว · อัปโหลดรูปพื้นที่ได้เลย': 'Area added · you can upload an area photo now', // i18n-ignore
  'เพิ่มรายการอื่น แล้วกด Enter': 'Add another item and press Enter', // i18n-ignore
  'เพิ่มอาคาร': 'Add building', // i18n-ignore
  'เพิ่มอาคารแล้ว · อัปโหลดรูปอาคารได้เลย': 'Building added · you can upload a building photo now', // i18n-ignore
  'เพิ่มอีเมลด้านบนเพื่อให้สิทธิ์สแกนเช็กอิน': 'Add an email above to grant check-in scanning', // i18n-ignore
  'เพิ่มอีเมลเจ้าหน้าที่': 'Add staff email', // i18n-ignore
  'เพิ่มเติม': 'More', // i18n-ignore
  'เพิ่มเมื่อ {0}': 'Added {0}', // i18n-ignore
  'เพิ่มเมื่อ {0} โดย {1}': 'Added {0} by {1}', // i18n-ignore
  'เพิ่มโซน': 'Add zone', // i18n-ignore
  'เพิ่มโซน Walk-in': 'Add walk-in zone', // i18n-ignore
  'เพิ่มโซน Walk-in แล้ว': 'Walk-in zone added', // i18n-ignore
  'เพิ่มโซนที่นั่ง': 'Add seat zone', // i18n-ignore
  'เพิ่มโซนแล้ว': 'Zone added', // i18n-ignore
  'เมนูหลัก': 'Main menu', // i18n-ignore
  'เมนูเจ้าหน้าที่': 'Staff menu', // i18n-ignore
  'เมื่อถึงเวลา ให้ทุกคนในกลุ่มมาพร้อมกันและแสดง QR นี้กับเจ้าหน้าที่ เจ้าหน้าที่จะนับจำนวนคนและยืนยันการเช็กอิน': 'When it\'s time, everyone in the group comes together and shows this QR to staff, who count people and confirm check-in', // i18n-ignore
  'เริ่ม': 'Start', // i18n-ignore
  'เริ่มจากเพิ่มอาคาร แล้วเพิ่มพื้นที่ในอาคารนั้น': 'Start by adding a building, then add areas inside it', // i18n-ignore
  'เริ่มต้นใช้งาน': 'Get started', // i18n-ignore
  'เริ่มที่เลข': 'Start at number', // i18n-ignore
  'เริ่มพัก': 'Start Break', // i18n-ignore
  'เรียงตาม': 'Sort by', // i18n-ignore
  'เรียงตามที่ว่าง': 'Sort by availability', // i18n-ignore
  'เรียงตามระยะทาง': 'Sort by distance', // i18n-ignore
  'เลขเริ่ม': 'Starting number', // i18n-ignore
  'เลขเริ่ม 0–999': 'Starting number 0–999', // i18n-ignore
  'เลขเริ่มต้น': 'Starting number', // i18n-ignore
  'เลยเวลานี้ระบบปล่อยที่นั่ง (No-show) และปิดรับจองรอบนั้น': 'After this the system releases the seat (No-show) and closes booking for that session', // i18n-ignore
  'เลยเวลาเช็กอินของรอบนี้แล้ว ({0} นาทีหลังเริ่ม) เลือกรอบถัดไป': 'The check-in window for this session has passed ({0} min after the start). Choose the next session', // i18n-ignore
  'เลยเวลาเช็กอินตามนโยบายแล้ว ติดต่อเจ้าหน้าที่': 'The policy check-in window has passed. Contact staff', // i18n-ignore
  'เลิกทำ': 'Undo', // i18n-ignore
  'เลือก {0}': 'Select {0}', // i18n-ignore
  'เลือก {0} อาคาร:': '{0} {0|building|buildings} selected:', // i18n-ignore
  'เลือกช่วงเวลา': 'Choose a time', // i18n-ignore
  'เลือกช่วงเวลาก่อน': 'Choose a time first', // i18n-ignore
  'เลือกที่นั่ง': 'Choose a seat', // i18n-ignore
  'เลือกที่นั่งตามที่ต้องการ': 'Choose the seat you want', // i18n-ignore
  'เลือกที่นั่งตามปลั๊ก หน้าต่าง หรือโต๊ะที่ชอบ': 'Pick a seat by outlet, window or favorite desk', // i18n-ignore
  'เลือกที่นั่งตามหมายเลข หรือเข้าโซน Walk-in ที่ไม่ต้องเลือกที่นั่ง': 'Pick a numbered seat, or use a walk-in zone with no seat to pick', // i18n-ignore
  'เลือกที่นั่งที่ใช่': 'Pick the right seat', // i18n-ignore
  'เลือกที่นั่งบนผังก่อนยืนยัน': 'Pick a seat on the map before confirming', // i18n-ignore
  'เลือกพื้นที่จากความว่างและสิ่งอำนวยความสะดวก แล้วจองที่นั่งได้ใน 3 ขั้น': 'Choose a space by availability and facilities, then book a seat in 3 steps', // i18n-ignore
  'เลือกวันบนปฏิทิน': 'Pick a date on the calendar', // i18n-ignore
  'เลือกวันและเวลา โซน แล้วเลือกที่นั่งจากผังตามปลั๊กไฟ ริมหน้าต่าง หรือแบบโต๊ะ': 'Choose date and time, zone, then a seat on the map by outlet, window or desk type', // i18n-ignore
  'เลือกหลายอาคาร': 'Select multiple buildings', // i18n-ignore
  'เลือกอาคารที่คุณอยู่': 'Choose your building', // i18n-ignore
  'เลือกอาคารหรือพื้นที่จากรายการด้านซ้าย': 'Choose a building or area from the list on the left', // i18n-ignore
  'เลือกอาคารอย่างน้อย 1 แห่ง': 'Choose at least 1 building', // i18n-ignore
  'เลือกเวลาอื่น': 'Choose another time', // i18n-ignore
  'เลือกโซน แล้วเลือกที่นั่งตามหมายเลขในขั้นถัดไป': 'Choose a zone, then pick a numbered seat in the next step', // i18n-ignore
  'เลือกโซนก่อน': 'Choose a zone first', // i18n-ignore
  'เลือกได้สูงสุด {0} รายการ': 'Choose up to {0} {0|item|items}', // i18n-ignore
  'เวลา': 'Time', // i18n-ignore
  'เวลาทั้งหมดเป็นเวลาประเทศไทย (UTC+7)': 'All times are Thailand time (UTC+7)', // i18n-ignore
  'เวลาปิด': 'Closing time', // i18n-ignore
  'เวลาปิดต้องหลังเวลาเปิด': 'Closing time must be after opening time', // i18n-ignore
  'เวลาปิดวัน{0}': '{0} closing time', // i18n-ignore
  'เวลาพิเศษ': 'Special hours', // i18n-ignore
  'เวลาสิ้นสุด': 'End time', // i18n-ignore
  'เวลาเปิด': 'Opening time', // i18n-ignore
  'เวลาเปิดต้องไม่เกิน 23:00': 'Opening time must be no later than 23:00', // i18n-ignore
  'เวลาเปิดวัน{0}': '{0} opening time', // i18n-ignore
  'เวลาเปิด–ปิด': 'Opening hours', // i18n-ignore
  'เวลาเปิด–ปิด{0}': 'Opening hours{0}', // i18n-ignore
  'เวลาเปิด–ปิดตามอาคาร {0}': 'Opening hours follow building {0}', // i18n-ignore
  'เวลาเปิด–ปิดต้องเป็นต้นชั่วโมง ระหว่าง 00:00–24:00': 'Opening hours must be on the hour, between 00:00–24:00', // i18n-ignore
  'เวลาเปิด–ปิดและรูปอาคารจะถูกลบไปด้วย': 'Its opening hours and building photo will be deleted too', // i18n-ignore
  'เวลาเริ่ม': 'Start time', // i18n-ignore
  'เว้นว่างเพื่อใช้ตำแหน่งอาคาร (หมุดสีเทา) หรือคลิกบนแผนที่เพื่อปักหมุดของพื้นที่นี้': 'Leave blank to use the building\'s location (grey pin), or click the map to pin this area', // i18n-ignore
  'เสร็จสิ้น': 'Done', // i18n-ignore
  'เสาร์': 'Saturday', // i18n-ignore
  'เหตุผล': 'Reason', // i18n-ignore
  'เหตุผล (นักศึกษาเห็นข้อความนี้)': 'Reason (students see this)', // i18n-ignore
  'เหตุผลที่ปิด': 'Reason for closing', // i18n-ignore
  'เหตุผลที่ปิด (นักศึกษาเห็นข้อความนี้)': 'Reason for closing (students see this)', // i18n-ignore
  'เหตุผลยาวเกินไป (สูงสุด 120 ตัวอักษร)': 'Reason is too long (max 120 characters)', // i18n-ignore
  'เหลือ': 'Left', // i18n-ignore
  'เหลือเวลาใช้งาน': 'Time remaining', // i18n-ignore
  'แก้ช่องที่มีข้อความสีแดง {0} ช่องก่อนบันทึก': 'Fix the {0} fields with red text before saving', // i18n-ignore
  'แก้ที่ STAFF_EMAILS / ADMIN_EMAILS': 'Change in STAFF_EMAILS / ADMIN_EMAILS', // i18n-ignore
  'แก้เวลาเปิด–ปิด': 'Edit opening hours', // i18n-ignore
  'แก้ในการตั้งค่า': 'Edit in settings', // i18n-ignore
  'แก้ไขวันที่ผ่านมาแล้วไม่ได้': 'Past dates can\'t be edited', // i18n-ignore
  'แต่ละโซนมีความจุของตัวเอง ไม่มีหมายเลขที่นั่ง ผู้ใช้เลือกโซนแล้วจองได้ทันที': 'Each zone has its own capacity and no seat numbers. People pick a zone and book right away', // i18n-ignore
  'แนะนำ': 'Recommended', // i18n-ignore
  'แนะนำบริการ': 'About the service', // i18n-ignore
  'แผนที่บางมดแสดงความหนาแน่นของแต่ละอาคารแบบสด ด้วยสัญลักษณ์ สี และเปอร์เซ็นต์': 'The Bang Mod map shows each building\'s live occupancy with symbols, colors and percentages', // i18n-ignore
  'แผนที่วิทยาเขตบางมด': 'Bang Mod campus map', // i18n-ignore
  'แผนที่สำหรับปักหมุด คลิกหรือลากหมุดเพื่อเปลี่ยนพิกัด': 'Map for pinning. Click or drag the pin to change the coordinates', // i18n-ignore
  'แผนผังตามพิกัดจริง · คลิกหรือลากหมุด': 'Layout by real coordinates · click or drag the pin', // i18n-ignore
  'แผนผังตามพิกัดจริง · ไม่มีรายละเอียดถนน': 'Layout by real coordinates · no street detail', // i18n-ignore
  'และที่นั่งถูกปล่อยคืน · พักได้ 1 ครั้ง {0} นาที (ช่วงมื้ออาหาร {1} นาที) · เช็กเอาต์ก่อนเวลาไม่เสียคะแนนและจองใหม่ได้ทันที': 'and the seat is released · one Break of {0} min ({1} min at meal times) · checking out early costs no points and you can book again right away', // i18n-ignore
  'และอีก {0} รายการ': 'and {0} more', // i18n-ignore
  'แสดง QR นี้กับเจ้าหน้าที่ หรือกดปุ่มเช็กอินด้านล่างเมื่อถึงที่นั่ง': 'Show this QR to staff, or press the check-in button below when you reach your seat', // i18n-ignore
  'แสดง QR นี้ที่จุดเช็กอินของพื้นที่': 'Show this QR at the area\'s check-in point', // i18n-ignore
  'แสดงทั้งหมด': 'Show all', // i18n-ignore
  'แสดงบนการ์ดพื้นที่และในขั้นตอนจอง นักศึกษากรองด้วยรายการเหล่านี้ได้': 'Shown on area cards and in the booking steps; students can filter by these', // i18n-ignore
  'แสดงรหัสผ่าน': 'Show password', // i18n-ignore
  'แสดงเวลาที่เหลือของผู้ใช้': 'Shows people\'s remaining time', // i18n-ignore
  'แสดงให้ผู้ใช้เห็นก่อนยืนยันการจอง': 'Shown to people before they confirm a booking', // i18n-ignore
  'โซน': 'Zone', // i18n-ignore
  'โซน A': 'Zone A', // i18n-ignore
  'โซน Walk-in': 'Walk-in zone', // i18n-ignore
  'โซน Walk-in {0}': 'Walk-in zone {0}', // i18n-ignore
  'โซน Walk-in ต้องมีความจุ 1–{0} ที่': 'A walk-in zone needs a capacity of 1–{0} {0|place|places}', // i18n-ignore
  'โซน Walk-in นี้ยังมีการจองที่ใช้งานอยู่': 'This walk-in zone still has active bookings', // i18n-ignore
  'โซน Walk-in ไม่มีที่นั่งตามหมายเลข': 'Walk-in zones have no numbered seats', // i18n-ignore
  'โซน {0}': 'Zone {0}', // i18n-ignore
  'โซนของที่นั่ง {0}': 'Zone of seat {0}', // i18n-ignore
  'โซนที่นั่งตามหมายเลข + โซน Walk-in ที่มีความจุของตัวเอง': 'Numbered-seat zones + walk-in zones with their own capacity', // i18n-ignore
  'โซนที่นั่งตามหมายเลขใช้ที่นั่งในตารางด้านล่าง โซน Walk-in ใช้ความจุของโซน': 'Numbered-seat zones use the seats in the table below; walk-in zones use the zone capacity', // i18n-ignore
  'โซนที่นั่งและโซน Walk-in': 'Seat zones and walk-in zones', // i18n-ignore
  'โซนนี้ยังมีการจองที่ใช้งานอยู่ เปลี่ยนรูปแบบโซนได้เมื่อไม่มีการจองค้าง': 'This zone still has active bookings. Its type can change once none are pending', // i18n-ignore
  'โซนนี้ไม่ได้อยู่ในพื้นที่เดียวกัน': 'This zone isn\'t in the same area', // i18n-ignore
  'โซนมากเกินไป (สูงสุด 30)': 'Too many zones (max 30)', // i18n-ignore
  'โซนอื่น': 'Other zones', // i18n-ignore
  'โซนเงียบ': 'Quiet zone', // i18n-ignore
  'โซนและความจุ': 'Zones and capacity', // i18n-ignore
  'โซนและรูปโซน': 'Zones and zone photos', // i18n-ignore
  'โต๊ะกลุ่ม': 'Group table', // i18n-ignore
  'โต๊ะเดี่ยว': 'Single desk', // i18n-ignore
  'โหมดช่วงสอบ': 'Exam mode', // i18n-ignore
  'โหมดมืด': 'Dark mode', // i18n-ignore
  'โหมดสว่าง': 'Light mode', // i18n-ignore
  'โหลด Google Maps ไม่สำเร็จ จึงแสดงแผนผังวิทยาเขตแทน': 'Couldn\'t load Google Maps, so the campus layout is shown instead', // i18n-ignore
  'ใกล้คุณและยังมีที่ว่าง': 'Near you with free places', // i18n-ignore
  'ใกล้ที่สุด': 'Nearest', // i18n-ignore
  'ใกล้ปิด': 'Closing soon', // i18n-ignore
  'ใกล้ปิด · {0}': 'Closing soon · {0}', // i18n-ignore
  'ใกล้หมดเวลา': 'Time almost up', // i18n-ignore
  'ใช้กับทุกพื้นที่ในอาคารนี้ ทั้งหมุดบนแผนที่ หน้าจอง และช่วงเวลาที่จองได้': 'Applies to every area in this building: the map pin, booking page and bookable hours', // i18n-ignore
  'ใช้งาน {0}': 'In use {0}', // i18n-ignore
  'ใช้งาน {0} จาก {1} ที่นั่ง': '{0} of {1} {1|seat|seats} in use', // i18n-ignore
  'ใช้งานครบ · {0}': 'Completed · {0}', // i18n-ignore
  'ใช้งานครบเวลา': 'Completed', // i18n-ignore
  'ใช้งานครบและเช็กอิน': 'Completed and checked in', // i18n-ignore
  'ใช้งานอยู่': 'In use', // i18n-ignore
  'ใช้งานเฉลี่ยต่อรอบ': 'Average use per session', // i18n-ignore
  'ใช้ช่วงจองล่วงหน้าที่สั้นลงและจำกัดชั่วโมงต่อวัน (ใช้ค่าที่เข้มกว่า)': 'Use a shorter advance booking window and a daily hour limit (the stricter value applies)', // i18n-ignore
  'ใช้ตารางปกติ {0}': 'Using the regular schedule {0}', // i18n-ignore
  'ใช้ตำแหน่งปัจจุบัน': 'Use current location', // i18n-ignore
  'ใช้ตำแหน่งอาคาร': 'Use building location', // i18n-ignore
  'ใช้สิทธิ์พักของรอบนี้แล้ว': 'You\'ve used this session\'s Break', // i18n-ignore
  'ใช้สิทธิ์พักของรอบนี้แล้ว · เช็กเอาต์ได้ทุกเมื่อโดยไม่เสียคะแนน': 'You\'ve used this session\'s Break · check out any time with no penalty', // i18n-ignore
  'ใช้อีเมลมหาวิทยาลัย เราจะส่งรหัสยืนยันไปที่อีเมลนี้': 'Use your university email; we\'ll send a verification code to it', // i18n-ignore
  'ใช้อีเมลมหาวิทยาลัยเพื่อดูความหนาแน่นผู้ใช้งานและจองที่นั่ง': 'Use your university email to see occupancy and book seats', // i18n-ignore
  'ใช้เวลาวันจันทร์กับ จ.–ศ.': 'Use Monday\'s hours for Mon–Fri', // i18n-ignore
  'ใช้ได้เฉพาะอีเมล @mail.kmutt.ac.th เท่านั้น': 'Only @mail.kmutt.ac.th emails can be used', // i18n-ignore
  'ใช้ได้เฉพาะอีเมล @{0} เท่านั้น': 'Only @{0} emails can be used', // i18n-ignore
  'ใส่ความจุแล้วบันทึก เพื่อเปิดให้จองโซนนี้': 'Enter a capacity and save to open this zone for booking', // i18n-ignore
  'ใส่จำนวนเต็ม {0} ถึง {1} {2}': 'Enter a whole number from {0} to {1} {2}', // i18n-ignore
  'ใส่เหตุผลที่ปิด นักศึกษาจะเห็นข้อความนี้': 'Enter a reason for closing; students will see it', // i18n-ignore
  'ให้สิทธิ์': 'Grant access', // i18n-ignore
  'ให้สิทธิ์เจ้าหน้าที่แก่ {0} แล้ว · มีผลในคำขอถัดไปของผู้ใช้ ไม่ต้องออกจากระบบ': 'Granted staff access to {0} · takes effect on their next request, no sign-out needed', // i18n-ignore
  'ให้เจ้าหน้าที่สแกน QR ของกลุ่มที่เคาน์เตอร์': 'Have staff scan the group\'s QR at the counter', // i18n-ignore
  'ให้เจ้าหน้าที่สแกน QR นี้ สมาชิกต้องมาครบอย่างน้อย {0} คน (ลงชื่อไว้ {1} คน)': 'Have staff scan this QR. At least {0} {0|member|members} must be present ({1} signed up)', // i18n-ignore
  'ได้ตามสะดวกเมื่อมาถึง รับได้สูงสุด {0} คน ช่วงที่เลือกเหลือ {1} ที่': 'Come any time; up to {0} {0|person|people}, {1} {1|place|places} left in the chosen time', // i18n-ignore
  'ไปกี่คน': 'How many people?', // i18n-ignore
  'ไปคนเดียว': 'Going alone', // i18n-ignore
  'ไปที่หน้านี้': 'Go to this page', // i18n-ignore
  'ไปที่หน้าสมัครสมาชิก': 'Go to the sign-up page', // i18n-ignore
  'ไปยังหน้าอื่น': 'Go to another page', // i18n-ignore
  'ไปวันที่เปิดถัดไป ({0})': 'Go to the next open day ({0})', // i18n-ignore
  'ไปเป็นกลุ่ม': 'Going as a group', // i18n-ignore
  'ไฟล์หรือข้อมูลที่ส่งมาใหญ่เกินไป': 'The file or data sent is too large', // i18n-ignore
  'ไฟล์ใหญ่เกินไป': 'File is too large', // i18n-ignore
  'ไม่กำหนดจำนวนผู้ใช้ขั้นต่ำ': 'No minimum number of people', // i18n-ignore
  'ไม่ต้องเลือกที่นั่ง นั่งที่ว่างในโซนได้เลย': 'No seat to pick; sit anywhere free in the zone', // i18n-ignore
  'ไม่ทราบผู้แก้ไข': 'Unknown editor', // i18n-ignore
  'ไม่พบกล้องบนอุปกรณ์นี้': 'No camera found on this device', // i18n-ignore
  'ไม่พบกล้องหลังบนอุปกรณ์นี้': 'No rear camera found on this device', // i18n-ignore
  'ไม่พบคุณที่ที่นั่ง · กดพักหรือกลับที่นั่งภายใน {0} นาที': 'You weren\'t found at your seat · start a Break or return within {0} min', // i18n-ignore
  'ไม่พบที่นั่ง': 'Seat not found', // i18n-ignore
  'ไม่พบที่นั่งนี้ กรุณาเลือกที่นั่งใหม่': 'Seat not found. Please choose another seat', // i18n-ignore
  'ไม่พบบัญชีนี้แล้ว': 'This account no longer exists', // i18n-ignore
  'ไม่พบพื้นที่': 'Area not found', // i18n-ignore
  'ไม่พบพื้นที่ตามเงื่อนไข': 'No spaces match your filters', // i18n-ignore
  'ไม่พบรหัสยืนยันที่ใช้ได้ กรุณาขอรหัสใหม่': 'No valid verification code found. Please request a new one', // i18n-ignore
  'ไม่พบรายการจอง': 'Booking not found', // i18n-ignore
  'ไม่พบรายการจองจากรหัสนี้ · ตรวจรหัส BK- ใต้ QR ในบัตรผ่านอีกครั้ง': 'No booking found for this code · check the BK- code under the QR in the pass again', // i18n-ignore
  'ไม่พบรูปภาพ': 'Image not found', // i18n-ignore
  'ไม่พบหน้านี้': 'Page not found', // i18n-ignore
  'ไม่พบอาคาร': 'Building not found', // i18n-ignore
  'ไม่พบอีเมลนี้ในรายชื่อเจ้าหน้าที่': 'This email isn\'t in the staff list', // i18n-ignore
  'ไม่พบเส้นทางนี้': 'Route not found', // i18n-ignore
  'ไม่พบโซน': 'Zone not found', // i18n-ignore
  'ไม่พบโซน Walk-in นี้': 'Walk-in zone not found', // i18n-ignore
  'ไม่พบไฟล์รูปภาพ': 'Image file not found', // i18n-ignore
  'ไม่มีการจองอื่นที่กำลังจะมาถึง': 'No other upcoming bookings', // i18n-ignore
  'ไม่มีการเปลี่ยนแปลง': 'No changes', // i18n-ignore
  'ไม่มีที่นั่งต้องจัดการ': 'No seats to handle', // i18n-ignore
  'ไม่มีที่นั่งเกินเวลาในตอนนี้': 'No seats over time right now', // i18n-ignore
  'ไม่มีรอบให้จองในวันที่เลือก': 'No sessions to book on the chosen date', // i18n-ignore
  'ไม่มีหมายเลขที่นั่ง · กำหนดความจุรวมของพื้นที่หรือของแต่ละโซน': 'No seat numbers · set the total capacity of the area or of each zone', // i18n-ignore
  'ไม่มีหมายเลขที่นั่ง · มอนิเตอร์แสดงจำนวน เช่น 42/100': 'No seat numbers · the monitor shows a count, e.g. 42/100', // i18n-ignore
  'ไม่มีอาคารในสถานะนี้': 'No buildings in this state', // i18n-ignore
  'ไม่มีโซน': 'No zones', // i18n-ignore
  'ไม่รับจองทั้งวัน': 'No bookings all day', // i18n-ignore
  'ไม่รู้จักการตั้งค่า {0}': 'Unknown setting {0}', // i18n-ignore
  'ไม่ว่าง': 'Unavailable', // i18n-ignore
  'ไม่อยู่ที่นั่ง': 'Away from seat', // i18n-ignore
  'ไม่อยู่ที่นั่ง {0}': 'Away from seat {0}', // i18n-ignore
  'ไม่อยู่ที่นั่งเกิน {0} นาทีโดยไม่กดพัก': 'Away from seat over {0} min without a Break', // i18n-ignore
  'ไม่อยู่เกิน 15 นาทีโดยไม่กดพัก · ครบ 20 นาทีจะปล่อยที่นั่งและหักเครดิต': 'Away over 15 min without a Break · at 20 min the seat is released and credit deducted', // i18n-ignore
  'ไม่เช็กอิน (No-show)': 'No check-in (No-show)', // i18n-ignore
  'ไม่เช็กอิน {0} นาที (เกินช่วงผ่อนผัน {1} นาที)': 'No check-in for {0} min (past the {1}-min grace period)', // i18n-ignore
  'ไม่เช็กอินใน {0} นาทีหลังเริ่มรอบ = No-show ที่นั่งถูกปล่อยคืน{1}': 'No check-in within {0} min of the start = No-show; the seat is released{1}', // i18n-ignore
  'ไม่เปิด': 'Closed', // i18n-ignore
  'ไม่ได้รับอนุญาตให้ใช้กล้อง · เปิดสิทธิ์กล้องในการตั้งค่าเบราว์เซอร์': 'Camera permission denied · allow the camera in your browser settings', // i18n-ignore
  'ไม่ได้รับอนุญาตให้ใช้ตำแหน่ง': 'Location permission denied', // i18n-ignore
  'ไม่ได้สแกนเช็กอินภายใน {0} นาที': 'No check-in scan within {0} min', // i18n-ignore
  'ไม่ได้อยู่ระหว่างพัก': 'Not on a Break', // i18n-ignore
  'ไม่ได้เช็กอิน (No-show)': 'No check-in (No-show)', // i18n-ignore
  'ไม่ได้เช็กอิน (No-show) · {0}': 'No check-in (No-show) · {0}', // i18n-ignore
  'ไม่ได้เช็กเอาต์เมื่อหมดเวลา': 'Didn\'t check out when time ran out', // i18n-ignore
  'ไวท์บอร์ด': 'Whiteboard', // i18n-ignore
  '◀ ฝั่งหน้าต่าง': '◀ Window side', // i18n-ignore
  '{0} (เฉลี่ย)': '{0} (average)', // i18n-ignore
  '{0} ความหนาแน่น {1}% ({2}) · เช็กอิน {3} จาก {4} ที่': '{0} occupancy {1}% ({2}) · {3} of {4} {4|place|places} checked in', // i18n-ignore
  '{0} ไม่เปิด': '{0} closed', // i18n-ignore
  'ความหนาแน่น': 'Occupancy', // i18n-ignore
  'ความหนาแน่นรายชั่วโมง': 'Hourly occupancy', // i18n-ignore
  'ความหนาแน่นเฉลี่ยรายชั่วโมง 08:00–20:00': 'Average occupancy by hour, 08:00–20:00', // i18n-ignore
  'ช่วงที่หนาแน่นที่สุด {0} · เฉลี่ย {1}%': 'Busiest {0} · average {1}%', // i18n-ignore
  'ดูข้อมูลเป็นตาราง': 'View data as a table', // i18n-ignore
  'ที่นั่งที่มีคนเช็กอินเทียบกับที่นั่งที่เปิดทั้งหมด · ห้องประชุมนับเป็นห้องต่อชั่วโมง': 'Places with someone checked in vs all places open · meeting rooms count as room-hours', // i18n-ignore
  'ที่นั่งที่เปิด': 'Places open', // i18n-ignore
  'ผลลัพธ์ของรอบที่จบแล้ว': 'Outcomes of ended sessions', // i18n-ignore
  'ยังไม่มีการเช็กอินในช่วงนี้': 'No check-ins in this period yet', // i18n-ignore
  'รอบที่จบแล้วในช่วงนี้': 'Sessions ended in this period', // i18n-ignore
  'สัดส่วนผลลัพธ์: ใช้งานครบเวลา พักเกินเวลา และไม่เช็กอิน': 'Outcome shares: completed, Break overrun and no check-in', // i18n-ignore
  'อัตราการใช้งาน': 'Utilization', // i18n-ignore
  'อัตราการใช้งานตามพื้นที่': 'Utilization by space', // i18n-ignore
  'เฉลี่ยทั้งประเภท · {0} พื้นที่': 'Type average · {0} {0|space|spaces}', // i18n-ignore
  'เช็กอิน {0} จาก {1} ที่': '{0} of {1} {1|place|places} checked in', // i18n-ignore
  'ไม่เปิดในช่วงนี้': 'Closed during this time', // i18n-ignore
  'ไม่มาเช็กอิน': 'No-show', // i18n-ignore
  'ชื่อพื้นที่ภาษาอังกฤษ': 'English name', // i18n-ignore
  'ชื่ออาคารภาษาอังกฤษ': 'English name', // i18n-ignore
  'ไม่บังคับ · เว้นว่างไว้ โหมดภาษาอังกฤษจะแสดงชื่อภาษาไทย': 'Optional · leave empty to show the Thai name in English mode', // i18n-ignore
}
