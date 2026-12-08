// Starting data for a new database, around the KMUTT Bang Mod campus. `npm run db:setup`
// only inserts what is missing, so edits made in the admin portal (/admin/spaces) are kept.
// Library spaces list their seats (and optionally zones); other spaces use `capacity`.
export const buildings = [
  { id: 'bld-library', name: 'หอสมุด', lat: 13.65155, lng: 100.49395 },
  { id: 'bld-cb2', name: 'อาคารเรียนรวม 2', lat: 13.65045, lng: 100.4952 },
  { id: 'bld-lx', name: 'อาคาร Learning Exchange', lat: 13.6521, lng: 100.4947 },
  { id: 'bld-activity', name: 'อาคารกิจกรรมนักศึกษา', lat: 13.6498, lng: 100.4941 },
]

const halves = (seats, names) => {
  const half = Math.ceil(seats.length / 2)
  return [
    { name: names[0], seats: seats.slice(0, half) },
    { name: names[1], seats: seats.slice(half) },
  ]
}

export const spaces = [
  {
    id: 'lib-central',
    name: 'ห้องอ่านหนังสือกลาง',
    category: 'library',
    building: 'หอสมุด',
    floor: 'ชั้น 2',
    lat: 13.65155,
    lng: 100.49395,
    seats: ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09', 'A10', 'A11', 'A12'],
    zones: ['โซน A · ฝั่งหน้าต่าง', 'โซน B · ฝั่งใน'],
    amenities: ['ปลั๊กไฟทุกที่นั่ง', 'Wi-Fi', 'เครื่องปรับอากาศ'],
    rules: ['งดใช้เสียง', 'ห้ามนำอาหารเข้าพื้นที่'],
  },
  {
    id: 'lib-quiet',
    name: 'โซนอ่านหนังสือเงียบ',
    category: 'library',
    building: 'อาคารเรียนรวม 2',
    floor: 'ชั้น 4',
    lat: 13.65045,
    lng: 100.4952,
    seats: ['Q01', 'Q02', 'Q03', 'Q04', 'Q05', 'Q06', 'Q07', 'Q08'],
    zones: ['โซน A · ฝั่งหน้าต่าง', 'โซน B · ฝั่งใน'],
    amenities: ['ปลั๊กไฟ', 'Wi-Fi', 'โคมไฟส่วนตัว'],
    rules: ['งดใช้เสียงโดยเด็ดขาด', 'ปิดเสียงโทรศัพท์'],
  },
  {
    id: 'cow-hub',
    name: 'โซนทำงานร่วมกัน Learning Hub',
    category: 'coworking',
    building: 'อาคาร Learning Exchange',
    floor: 'ชั้น 1',
    lat: 13.6521,
    lng: 100.4947,
    capacity: 24,
    amenities: ['ปลั๊กไฟ', 'Wi-Fi', 'เครื่องปรับอากาศ', 'มุมกาแฟ'],
    rules: ['ใช้พื้นที่ตามช่วงเวลาที่จอง', 'พูดคุยได้ด้วยเสียงเบา'],
  },
  {
    id: 'cow-garden',
    name: 'Co-working ริมสวน',
    category: 'coworking',
    building: 'อาคารกิจกรรมนักศึกษา',
    floor: 'ชั้น 1',
    lat: 13.6498,
    lng: 100.4941,
    capacity: 10,
    amenities: ['Wi-Fi', 'ปลั๊กไฟ', 'พัดลม'],
    rules: ['ใช้พื้นที่ตามช่วงเวลาที่จอง'],
  },
  {
    id: 'meet-b3-1',
    name: 'ห้องประชุมกลุ่ม 1',
    category: 'meeting',
    building: 'อาคารเรียนรวม 2',
    floor: 'ชั้น 3',
    lat: 13.6505,
    lng: 100.4953,
    capacity: 8,
    minGroupSize: 3,
    amenities: ['จอแสดงผล', 'ไวท์บอร์ด', 'ปลั๊กไฟ'],
    rules: ['จองได้ครั้งละ 1 ชั่วโมง'],
  },
  {
    id: 'meet-lib-2',
    name: 'ห้องประชุมกลุ่ม หอสมุด',
    category: 'meeting',
    building: 'หอสมุด',
    floor: 'ชั้น 3',
    lat: 13.6516,
    lng: 100.494,
    capacity: 6,
    minGroupSize: 3,
    amenities: ['ไวท์บอร์ด', 'ปลั๊กไฟ', 'เครื่องปรับอากาศ'],
    rules: ['งดใช้เสียงดังรบกวนพื้นที่ข้างเคียง'],
  },
]

// Building id from the building name, and zone seat lists from the zone names.
for (const space of spaces) {
  space.buildingId = buildings.find((b) => b.name === space.building)?.id ?? null
  if (space.zones) space.zones = halves(space.seats, space.zones)
}
