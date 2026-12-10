import sys
OUT = sys.argv[1]

# ---------- primitives ----------
def glyph(level, size=12):
    if level == 'low':
        return f'<svg width="{size}" height="{size}" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="#22C55E" stroke="#166534" stroke-width="1.5"/></svg>'
    if level == 'moderate':
        return f'<svg width="{size}" height="{size}" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="#fff" stroke="#92400E" stroke-width="1.5"/><path d="M8 1.5a6.5 6.5 0 0 1 0 13z" fill="#FBBF24"/></svg>'
    if level == 'high':
        return f'<svg width="{size}" height="{size}" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1 15 8 8 15 1 8z" fill="#EF4444" stroke="#991B1B" stroke-width="1.5"/></svg>'
    return f'<svg width="{size}" height="{size}" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5" fill="#A8A29E"/></svg>'

def level_of(p):
    return 'high' if p >= 80 else 'moderate' if p >= 50 else 'low'
LABEL = {'low': 'ว่าง', 'moderate': 'ปานกลาง', 'high': 'หนาแน่น'}

def badge(p, solid=False):
    lv = level_of(p); lab = 'เต็ม' if p >= 100 else LABEL[lv]
    cls = 'badge solid' if solid else f'badge {lv}'
    return f'<span class="{cls}">{glyph(lv)} {lab} • {p}%</span>'

def closed_pill():
    return '<span class="badge closed">☾ ปิดอยู่</span>'.replace('☾ ', moon() + ' ')

def moon():
    return '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>'

def meter(p):
    lv = level_of(p)
    return f'<span class="meter"><span class="fill {lv}" style="width:{max(p,3)}%"></span></span>'

def icon(name, size=18):
    paths = {
        'map': '<path d="M9 3 3 6v15l6-3 6 3 6-3V3l-6 3-6-3z"/><path d="M9 3v15M15 6v15"/>',
        'seat': '<path d="M5 11V6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v5"/><path d="M3 11h18v5H3zM6 16v4M18 16v4"/>',
        'cal': '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18M9 15l2 2 4-4"/>',
        'search': '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
        'plug': '<path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4"/>',
        'wifi': '<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M2 9a15 15 0 0 1 20 0"/><circle cx="12" cy="19.5" r="1"/>',
        'snow': '<path d="M12 2v20M4.9 4.9l14.2 14.2M2 12h20M4.9 19.1 19.1 4.9"/>',
        'quiet': '<path d="M11 5 6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6"/>',
        'check': '<path d="m5 12 5 5L20 7"/>',
        'shield': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
        'arrowl': '<path d="M19 12H5M12 19l-7-7 7-7"/>',
        'arrowr': '<path d="M5 12h14M12 5l7 7-7 7"/>',
        'x': '<path d="M18 6 6 18M6 6l12 12"/>',
        'clock': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
        'coffee': '<path d="M17 8h1a4 4 0 0 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z"/><path d="M6 2v3M10 2v3M14 2v3"/>',
        'alert': '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
        'user': '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
        'lock': '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
        'pause': '<path d="M9 5v14M15 5v14"/>',
        'login': '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
        'monitor': '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/><circle cx="12" cy="10" r="2"/>',
        'foot': '<path d="M4 16v-2.4C4 11.5 3 10.5 3 8c0-2.7 1.5-6 4.5-6C9.4 2 10 3.8 10 5.5c0 3.1-2 5.7-2 8.7V16a2 2 0 1 1-4 0zM20 20v-2.4c0-2.1 1-3.1 1-5.6 0-2.7-1.5-6-4.5-6C14.6 6 14 7.8 14 9.5c0 3.1 2 5.7 2 8.7V20a2 2 0 1 0 4 0z"/>',
        'sliders': '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
        'chart': '<path d="M3 3v18h18M7 16v-4M12 16V8M17 16v-7"/>',
        'bell': '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
        'info': '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
        'pin': '<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
        'gauge': '<path d="M12 14l4-4M3.3 19a10 10 0 1 1 17.4 0"/>',
        'qr': '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h4v4"/>',
        'users': '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 3.1a4 4 0 0 1 0 7.8M22 21a7 7 0 0 0-5-6.7"/>',
        'searchx': '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8.5 8.5l5 5M13.5 8.5l-5 5"/>',
        'undo': '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    }
    return f'<svg class="ic" width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{paths[name]}</svg>'

def btn(text, v='primary', ic=None, extra=''):
    return f'<span class="btn {v} {extra}">{icon(ic) if ic else ""}{text}</span>'

def brand(suffix=None):
    s = f'<span class="tag-suffix">{suffix}</span>' if suffix else ''
    return f'<span class="brand"><span class="mark">S</span><span class="word">seat<b>.</b>kmutt</span>{s}</span>'

def topbar_desktop(active):
    items = [('map', 'หน้าหลัก'), ('seat', 'จองที่นั่ง'), ('cal', 'การจองของฉัน')]
    nav = ''.join(f'<span class="navpill {"on" if i == active else ""}">{icon(ic,18)}{t}</span>' for i, (ic, t) in enumerate(items))
    return f'''<header class="topbar"><div class="topbar-in">{brand()}<nav class="navrow">{nav}</nav>
      <div class="row gap4"><span class="credit"><span class="subtle">เครดิต</span> <b>94</b></span><span class="avatar">UI</span></div></div></header>'''

def topbar_mobile():
    return f'<header class="topbar m"><div class="topbar-in m">{brand()}<span class="avatar">UI</span></div></header>'

def tabbar(active):
    items = [('map', 'หน้าหลัก'), ('seat', 'จองที่นั่ง'), ('cal', 'การจองของฉัน')]
    t = ''.join(f'<span class="tab {"on" if i == active else ""}">{icon(ic,22)}<span>{l}</span></span>' for i, (ic, l) in enumerate(items))
    return f'<nav class="tabbar">{t}</nav>'

def frame(name, w, body, h=None, note=''):
    hs = f'height:{h}px;' if h else ''
    n = f'<p class="frame-note">{note}</p>' if note else ''
    return f'''<div class="frame-wrap"><p class="frame-label">{name} <span>· {w}px</span></p>{n}
<section class="frame" data-name="{name}" style="width:{w}px;{hs}">{body}</section></div>'''

# ---------- data ----------
BUILDINGS = [('หอสมุด', 3, 112, 160, 70), ('อาคาร Learning Exchange', 2, 41, 90, 46), ('อาคารเรียนรวม 2', 1, 22, 60, 37), ('อาคารกิจกรรมนักศึกษา', 2, 52, 60, 87)]
VENUES = [
    ('ห้องอ่านหนังสือกลาง', 'ห้องสมุด', 'หอสมุด · ชั้น 2', 35, '78/120', ['ปลั๊กไฟ', 'Wi-Fi', 'แอร์', 'โซนเงียบ'], 'lib'),
    ('โซนทำงานร่วมกัน Learning Hub', 'Co-working', 'อาคาร Learning Exchange · ชั้น 1', 46, '27/50', ['ปลั๊กไฟ', 'Wi-Fi', 'จอแสดงผล'], 'cow'),
    ('โซนอ่านหนังสือเงียบ', 'ห้องสมุด', 'หอสมุด · ชั้น 3', 62, '15/40', ['ปลั๊กไฟ', 'โซนเงียบ'], 'lib2'),
    ('Co-working ริมสวน', 'Co-working', 'อาคารกิจกรรมนักศึกษา · ชั้น 1', 87, '5/40', ['Wi-Fi', 'แอร์'], 'cow2'),
    ('ห้องประชุมกลุ่ม LX-204', 'ห้องประชุมกลุ่ม', 'อาคาร Learning Exchange · ชั้น 2', 0, 'ว่าง', ['จอแสดงผล', 'ไวท์บอร์ด'], 'mtg'),
    ('ห้องประชุมกลุ่ม หอสมุด 3', 'ห้องประชุมกลุ่ม', 'หอสมุด · ชั้น 3', 100, 'เต็ม', ['จอแสดงผล'], 'mtg2'),
]

def thumb(kind, h=None, tag=True):
    bg = {'lib': '#E7EFE4', 'lib2': '#E9E6F3', 'cow': '#FBEADB', 'cow2': '#E4F0EA', 'mtg': '#E6EEF6', 'mtg2': '#F3E7E2'}[kind]
    style = f'background:{bg};' + (f'height:{h}px;' if h else '')
    scene = '''<svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" class="scene" aria-hidden="true">
      <rect x="40" y="128" width="240" height="8" rx="4" fill="#3A3532"/><rect x="58" y="136" width="6" height="40" fill="#3A3532"/><rect x="256" y="136" width="6" height="40" fill="#3A3532"/>
      <rect x="80" y="92" width="60" height="36" rx="6" fill="#C2410C"/><rect x="150" y="100" width="48" height="28" rx="6" fill="#F37021" opacity=".85"/>
      <circle cx="232" cy="108" r="16" fill="#22C55E" opacity=".8"/><rect x="220" y="122" width="24" height="6" rx="3" fill="#A8A29E"/></svg>'''
    t = '<span class="illus-tag">ภาพประกอบ</span>' if tag else ''
    return f'<div class="thumb" style="{style}">{scene}{t}</div>'

AMEN_IC = {'ปลั๊กไฟ': 'plug', 'Wi-Fi': 'wifi', 'แอร์': 'snow', 'โซนเงียบ': 'quiet', 'จอแสดงผล': 'monitor', 'ไวท์บอร์ด': 'sliders'}

def venue_card(v, featured=False, closed=False):
    name, cat, where, p, free, amen, kind = v
    full = (not closed) and p >= 100
    top = closed_pill() if closed else badge(p, solid=True)
    stat = (f'<p class="row between sm"><span class="muted">ตอนนี้ปิดอยู่</span><b class="tab-num">{free.split("/")[-1] if "/" in free else "1 ห้อง"} ที่นั่ง</b></p>' if closed else
            f'<div class="stack4"><p class="row between sm"><span class="muted">ตอนนี้</span><b class="tab-num">{"ว่าง " + free + " ที่" if "/" in free else free}</b></p>{meter(p)}</div>')
    am = ''.join(f'<span class="amen">{icon(AMEN_IC[a],14)}{a}</span>' for a in amen)
    cta = btn('เต็มตอนนี้ · ดูรอบอื่น', 'secondary', extra='block') if full else btn('จองที่นี่', 'primary' if featured else 'secondary', extra='block')
    return f'''<article class="card venue">{thumb(kind)}<span class="ov-tl">{top}</span><span class="ov-tr">{cat}</span>
      <div class="venue-body"><div><h3 class="h3">{name}</h3><p class="sm muted">{where}</p></div>{stat}<div class="row wrap gap6">{am}</div>{cta}</div></article>'''

# ---------- campus map ----------
PINS = [(0.30, 0.38, 'หอสมุด', 70), (0.55, 0.30, 'อาคาร Learning Exchange', 46), (0.70, 0.62, 'อาคารเรียนรวม 2', 37), (0.36, 0.72, 'อาคารกิจกรรมนักศึกษา', 87)]

def campus_map(closed=False, labels=True, sel=None):
    pins = ''
    for x, y, n, p in PINS:
        lv = 'closed' if closed else level_of(p)
        lab = f'{n} · ปิดอยู่' if closed else f'{n} · {LABEL[level_of(p)]} • {p}%'
        ring = ' sel' if sel == n else ''
        lbl = f'<span class="pin-label">{lab}</span>' if labels or sel == n else ''
        pins += f'<span class="pin{ring}" style="left:{x*100}%;top:{y*100}%"><span class="pin-dot">{glyph(lv, 26 if not closed else 16)}</span>{lbl}</span>'
    return f'''<div class="map">
      <svg class="map-bg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs><pattern id="g" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M6 0H0V6" fill="none" stroke="#1C1917" stroke-opacity=".06" stroke-width=".3"/></pattern></defs>
        <rect width="100" height="100" fill="url(#g)"/>
        <path d="M-2 64 C 28 58, 56 72, 102 55" fill="none" stroke="#fff" stroke-width="5"/>
        <path d="M44 -2 C 47 30, 40 60, 49 102" fill="none" stroke="#fff" stroke-width="4"/>
        <ellipse cx="80" cy="82" rx="13" ry="9" fill="#22C55E" fill-opacity=".16"/><ellipse cx="14" cy="20" rx="9" ry="7" fill="#22C55E" fill-opacity=".12"/>
        <path d="M70 6 Q 86 12 96 4" fill="none" stroke="#38BDF8" stroke-opacity=".35" stroke-width="2"/></svg>
      {pins}<span class="map-chip">แผนผังจำลอง · ไม่ใช่มาตราส่วนจริง</span></div>'''

def building_list(closed=False, sel='หอสมุด', compact=False):
    rows = ''
    for n, sp, act, cap, p in BUILDINGS:
        on = ' on' if n == sel else ''
        right = closed_pill() if closed else badge(p)
        meta = f'{sp} พื้นที่ · {cap} ที่นั่ง' if closed else f'{sp} พื้นที่ · {act}/{cap} คน'
        m = '' if closed else meter(p)
        rows += f'<li class="brow{on}"><span class="row between gap12"><span class="minw0"><b class="block trunc">{n}</b><span class="sm muted tab-num">{meta}</span></span>{right}</span>{m}</li>'
    near = '' if closed else f'''<div class="near">{icon("pin",20)}<span><span class="xs block">ใกล้คุณและยังมีที่ว่าง</span><b>อาคารเรียนรวม 2</b> · 180 ม.</span></div>'''
    return f'''<div class="card blist"><div class="blist-head"><div class="row between"><h2 class="h3">อาคารทั้งหมด</h2><span class="sm subtle">{"เรียงตามที่ว่าง" if closed else "เรียงตามระยะทาง"}</span></div>{near}</div>
      <ul class="brows">{rows}</ul><div class="blist-foot"><span class="link">ดูพื้นที่ใน {sel} →</span></div></div>'''

def legend():
    return f'<ul class="legend"><li>{glyph("low",14)} ว่าง &lt; 50%</li><li>{glyph("moderate",14)} ปานกลาง 50–79%</li><li>{glyph("high",14)} หนาแน่น ≥ 80%</li></ul>'

def hero(closed=False, mobile=False):
    live = '<span class="dot grey"></span> นอกเวลาให้บริการ 08:00–20:00 น.' if closed else '<span class="dot green"></span> สดจากระบบจอง · อัปเดตทุก 20 วินาที · ล่าสุด 14:32 น.'
    h1 = 'ตอนนี้ปิดอยู่ · เปิด 08:00 น.' if closed else 'ตอนนี้ที่ไหนยังว่าง?'
    sub = '<p class="muted">จองรอบถัดไปไว้ล่วงหน้าได้เลย <span class="link">ไปหน้าจองที่นั่ง</span></p>' if closed else '<p class="muted">ว่างอยู่ <b class="ink tab-num">146</b> จาก <span class="tab-num">370</span> ที่ ใน 4 อาคาร</p>'
    lg = '' if closed else legend()
    return f'''<div class="hero {"m" if mobile else ""}"><div><p class="live sm">{live}</p><h1 class="{"display-m" if mobile else "display"}">{h1}</h1>{sub}</div>{lg}</div>'''

def preview_strip(closed=False, mobile=False):
    rows = ''
    for i, v in enumerate(VENUES[:4]):
        name, cat, where, p, free, amen, kind = v
        right = '' if mobile else (f'<div class="tr"><p class="sm muted tab-num">{free.split("/")[-1]} ที่นั่ง</p></div>' if closed else f'<div class="tr">{badge(p)}<p class="sm muted tab-num">ว่าง {free.split("/")[0]} ที่</p></div>')
        mb = '' if (closed or not mobile) else f'<div style="margin-top:6px">{badge(p)}</div>'
        rows += f'''<li class="prow">{thumb(kind, tag=False).replace('class="thumb"','class="thumb sm-thumb"')}<div class="minw0 flex1"><b class="block trunc">{name}</b><span class="sm muted trunc block">{cat} · {where}</span>{mb}</div>{right}{btn("จอง", "primary" if i == 0 else "secondary")}</li>'''
    title = 'จองล่วงหน้าสำหรับรอบถัดไป' if closed else 'ว่างที่สุดตอนนี้'
    return f'''<section><div class="row between mb12"><h2 class="h2">{title}</h2><span class="link">ดูพื้นที่ทั้งหมด →</span></div><ul class="card prows">{rows}</ul>
      <p class="xs subtle mt8">ภาพในรายการเป็นภาพประกอบ ยังไม่ใช่ภาพถ่ายจริงของพื้นที่</p></section>'''

def crosslinks(mobile=False):
    items = [('seat', 'ดูพื้นที่ทั้งหมดพร้อมรูป', 'ค้นหา กรองตามสิ่งอำนวยความสะดวก แล้วเลือกที่นั่งที่ใช่'),
             ('qr', 'การจองและ QR เช็กอิน', 'เช็กอินภายใน 15 นาที ใช้ Break Pass และดูคะแนนเครดิต'),
             ('users', 'จองห้องประชุมกลุ่ม', '3 คนขึ้นไป ล็อกห้องแล้วชวนเพื่อนสแกน QR เข้าร่วม')]
    cards = ''.join(f'<div class="card xlink"><span class="xicon">{icon(i,20)}</span><b>{t}</b><p class="sm muted">{d}</p><span class="link sm">ไปที่หน้านี้ →</span></div>' for i, t, d in items)
    return f'<div class="grid {"g1" if mobile else "g3"}">{cards}</div>'

# ---------- pages ----------
def landing_desktop(closed=False):
    return topbar_desktop(0) + f'''<main class="page">{hero(closed)}
      <div class="map-grid"><div class="card map-card">{campus_map(closed)}</div>{building_list(closed)}</div>
      {preview_strip(closed)}{crosslinks()}</main>
      <footer class="foot"><span>Seatsense · พื้นที่อ่านหนังสือและทำงาน KMUTT บางมด</span><span>เวลาทั้งหมดเป็นเวลาประเทศไทย (UTC+7)</span></footer>'''

def landing_mobile(closed=False):
    return topbar_mobile() + f'''<main class="page m">{hero(closed, True)}<div class="card map-card m">{campus_map(closed, labels=False, sel='หอสมุด')}</div>
      {building_list(closed)}{preview_strip(closed, True)}</main>''' + tabbar(0)

def filters(mobile=False):
    seg = ''.join(f'<span class="seg-i {"on" if i == 0 else ""}">{t}</span>' for i, t in enumerate(['ทั้งหมด', 'ห้องสมุด', 'Co-working', 'ห้องประชุมกลุ่ม']))
    chips = ''.join(f'<span class="chip {"on" if a == "ปลั๊กไฟ" else ""}">{icon(AMEN_IC[a] if a in AMEN_IC else "quiet",16)}{a}{(" " + icon("check",14)) if a == "ปลั๊กไฟ" else ""}</span>' for a in ['ปลั๊กไฟ', 'Wi-Fi', 'แอร์', 'โซนเงียบ', 'จอแสดงผล'])
    return f'''<div class="search">{icon("search",20)}<span class="ph">ค้นหาชื่อพื้นที่ อาคาร หรือสิ่งอำนวยความสะดวก</span></div>
      <div class="{"stack12" if mobile else "row between wrap gap12"}"><div class="seg nowrap-x">{seg}</div><div class="row gap8 {"nowrap-x" if mobile else "wrap"}">{chips}</div></div>'''

def book_desktop_grid(n=6):
    cards = ''.join(f'<li>{venue_card(v, featured=(i == 0))}</li>' for i, v in enumerate(VENUES[:n]))
    return f'''<main class="page"><div><h1 class="h1">จองที่นั่ง</h1><p class="muted">เลือกพื้นที่จากความว่างและสิ่งอำนวยความสะดวก แล้วจองที่นั่งได้ใน 3 ขั้น</p></div>
      {filters()}<div class="row between"><p class="sm muted">พบ <b class="ink">6</b> พื้นที่ <span class="link ml12">ล้างตัวกรอง</span></p><span class="select sm">เรียงตาม <span class="sel-box">ว่างมากที่สุด ▾</span></span></div>
      <ul class="grid g3">{cards}</ul></main>'''

def stepper(cur):
    steps = ['วันและเวลา', 'ชั้นและโซน', 'เลือกที่นั่ง']
    out = ''
    for i, s in enumerate(steps, 1):
        st = 'done' if i < cur else 'cur' if i == cur else 'up'
        dot = icon('check', 14) if st == 'done' else str(i)
        out += f'<span class="step {st}"><span class="sdot">{dot}</span><span class="slab">{s}</span></span>'
        if i < 3:
            out += f'<span class="sline {"done" if i < cur else ""}"></span>'
    return f'<div class="stepper">{out}</div>'

def slot_grid(sel='10:00'):
    out = ''
    data = [('08:00', 'ผ่านไปแล้ว', 'dis'), ('09:00', 'ว่าง 11', ''), ('10:00', 'ว่าง 12', ''), ('11:00', 'ว่าง 4', ''), ('12:00', 'เต็ม', 'dis'), ('13:00', 'ว่าง 2', ''),
            ('14:00', 'ว่าง 6', ''), ('15:00', 'ว่าง 9', ''), ('16:00', 'ว่าง 12', ''), ('17:00', 'ว่าง 12', ''), ('18:00', 'ว่าง 12', ''), ('19:00', 'ว่าง 12', '')]
    for t, r, c in data:
        h = int(t[:2]); lab = f'{t}–{h+1:02d}:00'
        cls = 'on' if t == sel else c
        out += f'<span class="slot {cls}"><b class="tab-num">{lab}</b><span class="xs">{r}</span></span>'
    return out

def day_strip():
    days = [('วันนี้', '6', 'ธ.ค.'), ('จ.', '7', 'ธ.ค.'), ('อ.', '8', 'ธ.ค.'), ('พ.', '9', 'ธ.ค.'), ('พฤ.', '10', 'ธ.ค.'), ('ศ.', '11', 'ธ.ค.'), ('ส.', '12', 'ธ.ค.')]
    return ''.join(f'<span class="day {"on" if i == 0 else ""}"><span class="xs">{w}</span><b>{d}</b><span class="xs">{m}</span></span>' for i, (w, d, m) in enumerate(days))

SEAT_STATE_IC = {'selected': 'check', 'unavailable': 'lock', 'reserved': 'clock', 'occupied': 'user', 'break': 'pause', 'alert': 'alert'}

def seat(label, state='available', outlet=False):
    ic = icon(SEAT_STATE_IC[state], 16) if state in SEAT_STATE_IC else ''
    pl = f'<span class="plug">{icon("plug",10)}</span>' if outlet and state != 'selected' else ''
    return f'<span class="seat {state}">{ic}<span class="seat-l">{label}</span>{pl}</span>'

def seat_legend():
    return '<div class="row wrap gap12 sm muted">' + ''.join(f'<span class="row gap6"><span class="seat-mini {s}">{icon(SEAT_STATE_IC[s],10) if s in SEAT_STATE_IC else ""}</span>{l}</span>' for s, l in [('available', 'ว่าง'), ('selected', 'ที่เลือก'), ('unavailable', 'ไม่ว่าง')]) + f'<span class="row gap6">{icon("plug",14)} มีปลั๊ก</span></div>'

def drawer(step, mobile=False):
    head = f'''<div class="dr-head"><div class="row between"><div><h2 class="h3">ห้องอ่านหนังสือกลาง</h2><p class="sm muted">ห้องสมุด · หอสมุด ชั้น 2 · ตอนนี้ว่าง</p></div><span class="iconbtn">{icon("x",20)}</span></div>{stepper(step)}</div>'''
    if step == 1:
        body = f'''<p class="label">วันที่</p><div class="row gap8 nowrap-x">{day_strip()}</div>
          <p class="label mt24">ช่วงเวลา (1 ชั่วโมง)</p><div class="slots {"c3" if mobile else "c4"}">{slot_grid()}</div>'''
        summary = '<p class="muted tab-num">อาทิตย์ 6 ธ.ค. · 10:00–11:00</p>'
        foot_btns = f'<span class="flex1"></span>{btn("ถัดไป", "primary", extra="trail")}'
        rules = ''
    elif step == 2:
        z = lambda n, s, p, on: f'<div class="zone {"on" if on else ""}"><span class="radio {"on" if on else ""}"></span><span class="flex1"><b class="block">{n}</b><span class="sm muted tab-num">{s}</span></span>{badge(p)}</div>'
        body = f'''<div class="row between"><b class="sm">หอสมุด · ชั้น 2</b><span class="demo">แบ่งโซนจากข้อมูลตัวอย่าง</span></div>
          <div class="stack12">{z("โซน A · ฝั่งหน้าต่าง","ว่าง 4 จาก 6 ที่",33,True)}{z("โซน B · ฝั่งใน","ว่าง 2 จาก 6 ที่",67,False)}</div>
          <p class="xs subtle">ความหนาแน่นในขั้นนี้คำนวณจากการจองในรอบที่เลือก ไม่ใช่จำนวนคนตอนนี้</p>'''
        summary = '<p class="muted tab-num">อาทิตย์ 6 ธ.ค. · 10:00–11:00 · โซน A</p>'
        foot_btns = f'{btn("ย้อนกลับ", "secondary", "arrowl")}<span class="flex1"></span>{btn("ถัดไป", "primary")}'
        rules = ''
    else:
        attrs = ''.join(f'<span class="chip {"on" if a == "ริมหน้าต่าง" else ""}">{a}</span>' for a in ['ปลั๊กไฟ', 'ริมหน้าต่าง', 'โต๊ะเดี่ยว', 'โต๊ะกลุ่ม'])
        seats = seat('A01', outlet=True) + seat('A02', 'unavailable') + seat('A03', outlet=True) + seat('A04', 'selected') + seat('A05', outlet=True) + seat('A06')
        body = f'''<div class="row between"><b class="sm">อยากได้ที่นั่งแบบไหน?</b><span class="demo">คุณสมบัติที่นั่งเป็นข้อมูลตัวอย่าง</span></div>
          <div class="row wrap gap8">{attrs}</div><p class="sm muted">ตรงเงื่อนไขและว่าง 3 ที่</p>{seat_legend()}
          <div class="seatmap"><div class="row between xs subtle"><span>◀ ฝั่งหน้าต่าง</span><span>ทางเดิน ▶</span></div><div class="seats">{seats}</div></div>'''
        summary = '<p class="muted tab-num">อาทิตย์ 6 ธ.ค. · 10:00–11:00 · โซน A</p><p class="mono seat-id">LIB-F2-A04</p>'
        foot_btns = f'{btn("ย้อนกลับ", "secondary", "arrowl")}<span class="flex1"></span>{btn("ยืนยันการจอง", "primary")}'
        rules = f'''<div class="callout primary">{icon("shield",20)}<div><b>ก่อนยืนยัน</b><p class="sm">เช็กอินภายใน 15 นาทีหลังเริ่มรอบ ไม่เช็กอิน = No-show (−10 คะแนน) และที่นั่งถูกปล่อยคืน · Break Pass ได้ 1 ครั้ง 45 นาที · ยกเลิกก่อนเริ่ม 30 นาทีไม่เสียคะแนน</p><p class="xs strong">คะแนนข้างต้น: ช่วงทดลอง ยังไม่หักคะแนนจริง</p></div></div>'''
    foot = f'<div class="dr-foot">{rules}<div class="row between wrap sm">{summary}</div><div class="row gap12">{foot_btns}</div></div>'
    return f'<aside class="drawer {"m" if mobile else ""}">{head}<div class="dr-body">{body}</div>{foot}</aside>'

def book_desktop_drawer(step):
    return topbar_desktop(1) + f'<div class="under">{book_desktop_grid(3)}<div class="scrim"></div>{drawer(step)}</div>'

def book_mobile():
    cards = ''.join(f'<li>{venue_card(v, featured=(i == 0))}</li>' for i, v in enumerate(VENUES[:2]))
    return topbar_mobile() + f'''<main class="page m"><div><h1 class="h1m">จองที่นั่ง</h1><p class="muted">เลือกพื้นที่จากความว่างและสิ่งอำนวยความสะดวก แล้วจองที่นั่งได้ใน 3 ขั้น</p></div>
      {filters(True)}<div class="row between"><p class="sm muted">พบ <b class="ink">6</b> พื้นที่</p><span class="sel-box sm">ว่างมากที่สุด ▾</span></div><ul class="grid g1">{cards}</ul></main>''' + tabbar(1)

def ring(text, sub):
    import math
    r = 52; c = 2 * math.pi * r; f = 0.62
    return f'''<div class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="{r}" fill="none" stroke="#F5F5F4" stroke-width="8"/>
      <circle cx="60" cy="60" r="{r}" fill="none" stroke="#F37021" stroke-width="8" stroke-linecap="round" stroke-dasharray="{c:.1f}" stroke-dashoffset="{c*(1-f):.1f}" transform="rotate(-90 60 60)"/></svg><b class="ring-t tab-num">{text}</b></div>'''

def qr_block(size=168):
    import random
    random.seed(7); n = 25; cell = size / n; rects = ''
    def finder(x, y):
        return f'<rect x="{x*cell}" y="{y*cell}" width="{7*cell}" height="{7*cell}" fill="#1C1917"/><rect x="{(x+1)*cell}" y="{(y+1)*cell}" width="{5*cell}" height="{5*cell}" fill="#fff"/><rect x="{(x+2)*cell}" y="{(y+2)*cell}" width="{3*cell}" height="{3*cell}" fill="#1C1917"/>'
    for i in range(n):
        for j in range(n):
            if (i < 8 and j < 8) or (i < 8 and j > n - 9) or (i > n - 9 and j < 8):
                continue
            if random.random() < 0.48:
                rects += f'<rect x="{j*cell:.2f}" y="{i*cell:.2f}" width="{cell:.2f}" height="{cell:.2f}" fill="#1C1917"/>'
    return f'<svg width="{size}" height="{size}" viewBox="0 0 {size} {size}" class="qr" aria-label="QR เช็กอิน (ตัวอย่าง)">{rects}{finder(0,0)}{finder(n-7,0)}{finder(0,n-7)}</svg>'

def active_pass(mobile=False):
    return f'''<section class="card pass {"m" if mobile else ""}"><div class="pass-bar"></div><div class="pass-in">
      <div class="stack16"><div class="row gap8"><span class="status ok">{icon("check",14)} ยืนยันแล้ว</span><span class="xs subtle">การจองถัดไป</span></div>
        <div><h2 class="h1">ห้องอ่านหนังสือกลาง</h2><p class="muted row gap6">{icon("pin",16)} หอสมุด · ชั้น 2 · ที่นั่ง <b class="mono ink">LIB-F2-A04</b></p><p class="muted tab-num">อาทิตย์ 6 ธ.ค. · 10:00–11:00</p></div>
        <div class="row gap16">{ring("12:41", "")}<div class="stack4"><b>เช็กอินภายใน</b><p class="sm muted">ไม่เช็กอินใน 15 นาทีหลังเริ่มรอบ = No-show (−10 คะแนน · ช่วงทดลอง ยังไม่หักคะแนนจริง)</p></div></div>
        <div class="row wrap gap8">{btn("เช็กอิน", "primary", "login")}{btn("รายละเอียด →", "ghost")}</div></div>
      <div class="qr-col"><div class="qr-tile">{qr_block(152 if mobile else 168)}</div><p class="mono sm strong">BK-7F3A21</p><p class="xs subtle center">แสดง QR นี้ที่จุดเช็กอินของพื้นที่</p></div></div></section>'''

def credit_card():
    return f'''<section class="card pad24 stack16" id="credit"><div class="row between"><h2 class="h3">คะแนนเครดิต</h2><span class="demo">ประวัติตัวอย่าง</span></div>
      <div class="gauge"><svg viewBox="0 0 200 110"><path d="M15 100a85 85 0 0 1 170 0" fill="none" stroke="#F5F5F4" stroke-width="14" stroke-linecap="round"/>
      <path d="M15 100a85 85 0 0 1 162 -26" fill="none" stroke="#15803D" stroke-width="14" stroke-linecap="round"/></svg><div class="gauge-t"><b class="tab-num">94</b><span class="sm muted">/100 · ปกติ</span></div></div>
      <div class="grid g3 gap8 center xs"><span class="thr on"><b class="block tab-num">≥ 70</b>ปกติ</span><span class="thr"><b class="block tab-num">40–69</b>วันละ 1 ครั้ง</span><span class="thr"><b class="block tab-num">&lt; 40</b>งดจอง 7 วัน</span></div>
      <p class="xs muted">No-show −10 · พักเกินเวลา −5 · ยึดที่ −15 · ยกเลิกกระชั้นชิด −3 · ใช้ครบ +2</p><p class="xs subtle">คะแนนลบทั้งหมด: ช่วงทดลอง ยังไม่หักคะแนนจริง</p></section>'''

def booking_list():
    rows = [('โซนทำงานร่วมกัน Learning Hub', 'จ. 7 ธ.ค. · 13:00–14:00', 'ok', 'ยืนยันแล้ว'), ('ห้องประชุมกลุ่ม LX-204', 'อ. 8 ธ.ค. · 15:00–16:00', 'wait', 'รอสมาชิก 2/3')]
    li = ''.join(f'<li class="brow2"><div class="minw0"><b class="block">{n}</b><span class="sm muted tab-num">{d}</span></div><span class="status {s}">{t}</span></li>' for n, d, s, t in rows)
    seg = '<div class="seg"><span class="seg-i on">กำลังจะถึง <span class="cnt">2</span></span><span class="seg-i">ประวัติ <span class="cnt">5</span></span></div>'
    return f'<section class="card pad24 stack16">{seg}<ul class="divide">{li}</ul></section>'

def mybookings_desktop():
    return topbar_desktop(2) + f'''<main class="page"><div><h1 class="h1">การจองของฉัน</h1><p class="muted">QR เช็กอิน เวลาที่เหลือ และคะแนนเครดิต</p></div>{active_pass()}
      <div class="two">{booking_list()}{credit_card()}</div></main>'''

def mybookings_mobile():
    return topbar_mobile() + f'''<main class="page m"><h1 class="h1m">การจองของฉัน</h1>{active_pass(True)}{booking_list()}</main>''' + tabbar(2)

def admin_shell(active, content, mobile=False):
    nav = [('monitor', 'Live Floor Monitor', 'Monitor'), ('foot', 'Patrol', 'Patrol'), ('sliders', 'Policies', 'Policies'), ('chart', 'Analytics', 'Analytics')]
    if mobile:
        tabs = ''.join(f'<span class="tab {"on" if i == active else ""}">{icon(ic,22)}<span>{s}</span></span>' for i, (ic, l, s) in enumerate(nav))
        return f'''<header class="topbar m"><div class="topbar-in m">{brand("Staff")}<span class="avatar">UI</span></div></header><main class="page m admin">{content}</main><nav class="tabbar c4">{tabs}</nav>'''
    items = ''.join(f'<li class="rail-i {"on" if i == active else ""}">{icon(ic,20)}{l}</li>' for i, (ic, l, s) in enumerate(nav))
    return f'''<div class="admin-wrap"><aside class="rail"><div class="rail-top">{brand("Staff")}</div><ul class="rail-nav">{items}</ul><div class="rail-foot"><span class="rail-i">{icon("arrowl",20)}หน้านักศึกษา</span></div></aside>
      <div class="admin-main"><header class="admin-top"><span class="sm muted row gap8"><span class="dot green"></span>พื้นที่เจ้าหน้าที่</span><span class="row gap8"><span class="sm muted tab-num">อาทิตย์ 6 ธ.ค. 14:32</span><span class="avatar">UI</span></span></header>
      <main class="page admin">{content}</main></div></div>'''

def demo_banner():
    return f'<div class="callout neutral">{icon("info",20)}<p class="sm"><b class="ink">โหมดสาธิต</b> — สถานะที่นั่ง การแจ้งเตือน และสถิติเป็นข้อมูลตัวอย่าง ยังไม่มีระบบสิทธิ์เจ้าหน้าที่บนเซิร์ฟเวอร์</p></div>'

ALERTS = [('LIB-F2-A12', 'hog', 'วางของทิ้งไว้ 45 นาที'), ('LIB-F2-A06', 'wait', 'ไม่เช็กอิน 43 นาที (เกินช่วงผ่อนผัน 15 นาที)'), ('LIB-F2-A02', 'hog', 'วางของทิ้งไว้ 36 นาที'), ('LIB-F2-A05', 'wait', 'ไม่เช็กอิน 19 นาที (เกินช่วงผ่อนผัน 15 นาที)')]

def alert_item(sid, kind, text, large=False, space=True):
    ic = 'alert' if kind == 'hog' else 'clock'
    sp = '<p class="xs subtle">ห้องอ่านหนังสือกลาง</p>' if space else ''
    return f'<li class="alert-i"><span class="aic {kind} {"lg" if large else ""}">{icon(ic,20)}</span><div class="flex1 minw0"><p class="mono strong">{sid}</p><p class="sm muted">{text}</p>{sp}</div>{btn("ปล่อยที่นั่ง", "secondary", extra="lg" if large else "")}</li>'

def floor_monitor():
    counts = [('check', '30', 'ว่าง', 'c-low'), ('clock', '8', 'จองแล้ว · รอเช็กอิน', 'c-res'), ('user', '38', 'ใช้งานอยู่', 'c-occ'), ('coffee', '9', 'พัก (Break Pass)', 'c-brk'), ('alert', '11', 'เกินเวลา / ยึดที่', 'c-alert')]
    tiles = ''.join(f'<li class="card kpi"><span class="kpi-ic {c}">{icon(i,20)}</span><span><b class="kpi-n tab-num">{n}</b><span class="xs muted block">{l}</span></span></li>' for i, n, l, c in counts)
    states = ['available', 'occupied', 'reserved', 'alert', 'available', 'break', 'occupied', 'occupied', 'available', 'alert', 'occupied', 'available', 'occupied', 'reserved', 'available', 'break']
    seats = ''.join(seat(f'A{i+1:02d}', s) for i, s in enumerate(states))
    leg = '<div class="row wrap gap12 sm muted">' + ''.join(f'<span class="row gap6"><span class="seat-mini {s}">{icon(SEAT_STATE_IC[s],10) if s in SEAT_STATE_IC else ""}</span>{l}</span>' for s, l in [('available', 'ว่าง'), ('reserved', 'จองแล้ว · รอเช็กอิน'), ('occupied', 'ใช้งานอยู่'), ('break', 'พัก'), ('alert', 'เกินเวลา / ยึดที่')]) + '</div>'
    al = ''.join(alert_item(*a, space=False) for a in ALERTS[:3])
    return f'''<div class="row between"><div><h1 class="h1">Live Floor Monitor</h1><p class="muted">สถานะที่นั่งรายพื้นที่และคิวแจ้งเตือน</p></div><span class="select sm">พื้นที่ <span class="sel-box">ห้องอ่านหนังสือกลาง · ชั้น 2 ▾</span></span></div>
      {demo_banner()}<ul class="grid g5">{tiles}</ul>
      <div class="mon-grid"><section class="card pad24 stack16"><div class="row between"><h2 class="h3">ห้องอ่านหนังสือกลาง · ชั้น 2</h2><span class="demo">ข้อมูลตัวอย่าง</span></div>{leg}<div class="seat-floor">{seats}</div></section>
      <section class="card pad24"><div class="row between"><h2 class="h3 row gap8"><span class="pk">{icon("bell",20)}</span>คิวแจ้งเตือน</h2><span class="bdg danger">3 รายการ</span></div><ul class="divide">{al}</ul></section></div>'''

def patrol(mobile=False, dialog=False):
    g1 = ''.join(alert_item(*a, large=True) for a in ALERTS)
    g2 = alert_item('COW-F1-S10', 'wait', 'พัก 54 นาที (เกินสิทธิ์ 45 นาที)', large=True).replace('ห้องอ่านหนังสือกลาง', 'โซนทำงานร่วมกัน Learning Hub')
    dlg = ''
    if dialog:
        dlg = f'''<div class="scrim"></div><div class="dialog card"><h2 class="h3">ปล่อยที่นั่ง LIB-F2-A12?</h2><div class="stack8 sm muted"><p class="ink strong">ยืนยันว่าคุณอยู่ที่ที่นั่ง LIB-F2-A12 และไม่มีผู้ใช้งานอยู่จริง</p>
          <p>วางของทิ้งไว้ 45 นาที · ห้องอ่านหนังสือกลาง</p><p>ผู้จองจะถูกหัก −15 คะแนน (ช่วงทดลอง ยังไม่หักคะแนนจริง) · เลิกทำได้ภายใน 5 วินาทีหลังยืนยัน</p></div>
          <div class="row end gap8">{btn("ยังไม่ปล่อย", "secondary")}{btn("ยืนยัน ปล่อยที่นั่ง", "danger")}</div></div>'''
    return f'''<div class="{"stack12" if mobile else "row between"}"><div><h1 class="{"h1m" if mobile else "h1"}">Patrol</h1><p class="muted">เฉพาะที่นั่งที่เกินเวลาตามนโยบายแล้ว (เช็กอิน 15 นาที · พัก 45 นาที) จัดกลุ่มตามอาคารและชั้น</p></div><span class="bdg danger">5 รายการ</span></div>
      {demo_banner()}<section class="card clip"><h2 class="ghead">หอสมุด · ชั้น 2<span class="sm muted">4 ที่นั่ง</span></h2><ul class="divide px">{g1}</ul></section>
      <section class="card clip"><h2 class="ghead">อาคาร Learning Exchange · ชั้น 1<span class="sm muted">1 ที่นั่ง</span></h2><ul class="divide px">{g2}</ul></section>{dlg}'''

def analytics():
    import random
    random.seed(42); hours = list(range(8, 20)); zones = ['ห้องอ่านหนังสือกลาง', 'โซนอ่านหนังสือเงียบ', 'Co-working ริมสวน', 'โซนทำงานร่วมกัน Learning Hub']
    import math
    head = ''.join(f'<th>{h:02d}</th>' for h in hours)
    rows = ''
    for z in zones:
        cells = ''
        for h in hours:
            v = min(100, round(20 + math.exp(-((h - 13.5) ** 2) / 10) * 70 + random.random() * 18 - 6))
            cells += f'<td class="hx{min(4, v // 20)}">{v}</td>'
        rows += f'<tr><th class="zl">{z}</th>{cells}</tr>'
    rates = ''.join(f'<li class="card pad20"><p class="sm muted">{l}</p><p class="kpi-big tab-num">{v}</p></li>' for l, v in [('อัตรา No-show', '8.4%'), ('พักเกินเวลา', '3.1%'), ('ใช้งานเฉลี่ยต่อรอบ', '48 นาที'), ('ปล่อยที่นั่งวันนี้', '12 ที่')])
    scale = ''.join(f'<span class="sw hx{i}"></span>' for i in range(5))
    return f'''<div class="row between"><div><h1 class="h1">Analytics</h1><p class="muted">ความหนาแน่นรายโซนรายชั่วโมง และอัตราการใช้งานผิดเงื่อนไข</p></div><div class="seg"><span class="seg-i on">7 วัน</span><span class="seg-i">30 วัน</span></div></div>
      <div class="callout warning">{icon("alert",20)}<p class="sm"><b>ข้อมูลตัวอย่างทั้งหมด</b> — ยังไม่มีสถิติการใช้งานจริงหรือผลการทดลองใช้</p></div><ul class="grid g4">{rates}</ul>
      <section class="card pad24"><div class="row between mb12"><h2 class="h3">ความหนาแน่นเฉลี่ย (%) · โซน × ชั่วโมง</h2><span class="row gap4 xs muted">0 {scale} 100</span></div>
      <table class="heat"><colgroup><col style="width:200px"/>{"<col/>" * 12}</colgroup><thead><tr><th class="zl">โซน</th>{head}</tr></thead><tbody>{rows}</tbody></table></section>'''

# ---------- component sheet ----------
def components_sheet():
    b = lambda v, t: f'<div class="stack8"><span class="xs subtle">{v}</span>{btn(t, v)}</div>'
    buttons = b('primary', 'ยืนยันการจอง') + b('secondary', 'จองที่นี่') + b('ghost', 'รายละเอียด') + b('danger', 'ยกเลิกการจอง') + f'<div class="stack8"><span class="xs subtle">primary · disabled</span>{btn("ยืนยันการจอง", "primary", extra="disabled")}<span class="xs subtle">เลือกที่นั่งบนผังก่อนยืนยัน</span></div>' + f'<div class="stack8"><span class="xs subtle">primary · loading</span>{btn("กำลังจอง…", "primary", extra="busy")}</div>'
    crowd = ''.join(f'<div class="stack8 center">{badge(p)}{badge(p, True)}{meter(p)}</div>' for p in (24, 63, 92)) + f'<div class="stack8 center">{badge(100)}{closed_pill()}</div>'
    seats = ''.join(f'<div class="stack8 center">{seat("A04", s, outlet=(s=="available"))}<span class="xs subtle">{s}</span></div>' for s in ['available', 'selected', 'unavailable', 'reserved', 'occupied', 'break', 'alert'])
    chips = '<span class="chip">ปลั๊กไฟ</span><span class="chip on">ริมหน้าต่าง ' + icon('check', 14) + '</span>' + '<div class="seg"><span class="seg-i on">ทั้งหมด</span><span class="seg-i">ห้องสมุด</span><span class="seg-i">Co-working</span></div>'
    statuses = '<span class="status ok">ยืนยันแล้ว</span><span class="status in">เช็กอินแล้ว</span><span class="status wait">รอสมาชิก</span><span class="status off">ยกเลิก</span><span class="status done">เสร็จสิ้น</span>'
    steppers = stepper(1) + stepper(2) + stepper(3)
    empty = f'''<div class="card empty">{icon("searchx",28)}<b>ไม่พบพื้นที่ตามเงื่อนไข</b><p class="sm muted">ลองลดตัวกรองหรือค้นหาด้วยชื่ออาคาร</p><span class="link">ล้างตัวกรองทั้งหมด</span></div>
      <div class="card empty">{icon("cal",28)}<b>ยังไม่มีการจอง</b><p class="sm muted">เลือกพื้นที่แล้วจองที่นั่งได้ใน 3 ขั้น</p>{btn("ค้นหาพื้นที่", "primary")}</div>
      <div class="card empty">{icon("check",28)}<b>เคลียร์ครบแล้ว</b><p class="sm muted">ไม่มีที่นั่งเกินเวลาในตอนนี้</p></div>'''
    error = f'<div class="callout danger">{icon("alert",20)}<div class="flex1"><b>โหลดข้อมูลไม่สำเร็จ</b><p class="sm">เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง</p></div>{btn("ลองใหม่", "secondary")}</div>'
    toast = f'<div class="toast">{icon("check",20)}<span class="flex1 sm strong">ปล่อยที่นั่ง LIB-F2-A12 แล้ว</span><span class="undo">เลิกทำ <span class="op">(4)</span></span></div>'
    skeleton = '<div class="card venue"><div class="sk" style="height:180px;border-radius:0"></div><div class="venue-body"><div class="sk" style="height:22px;width:66%"></div><div class="sk" style="height:14px;width:50%"></div><div class="sk" style="height:44px"></div></div></div>'
    sec = lambda t, c, cls='row wrap gap24 end-items': f'<section class="cs"><h3 class="cs-t">{t}</h3><div class="{cls}">{c}</div></section>'
    return f'''<main class="page sheet"><div><h1 class="h1">Components & states</h1><p class="muted">ทุกชิ้นตรงกับไฟล์ใน client/src/components — ดู docs/DESIGN_ARCHITECTURE.md</p></div>
      {sec("Buttons · buttonClass.js", buttons)}{sec("Crowd indicators · CrowdBadge.jsx (ว่าง &lt;50% · ปานกลาง 50–79% · หนาแน่น ≥80% · ปิดอยู่)", crowd)}{sec("Legend", legend())}
      {sec("Seat states · SeatMap.jsx", seats)}{sec("Chips & segmented · ui.jsx", chips)}{sec("Booking status · StatusBadge.jsx", statuses)}
      {sec("Stepper · Stepper.jsx (step 1 / 2 / 3)", steppers, "stack16 w420")}{sec("Empty states · ui.jsx EmptyState", empty, "grid g3")}
      {sec("Error · ErrorState / Undo toast · UndoToast.jsx / Loading skeleton", error + toast + skeleton, "grid g3")}</main>'''

CSS = r'''
:root{--brand:#F37021;--canvas:#FAFAF9;--surface:#fff;--surface-2:#F5F5F4;--border:#E7E5E4;--border-strong:#D6D3D1;--ink:#1C1917;--ink-muted:#57534E;--ink-subtle:#78716C;
--primary:#C2410C;--primary-hover:#9A3412;--primary-soft:#FFF7ED;--primary-soft-ink:#9A3412;--success:#15803D;--success-soft:#DCFCE7;--warning:#B45309;--warning-soft:#FEF3C7;--danger:#B91C1C;--danger-soft:#FEE2E2;
--low:#22C55E;--low-soft:#DCFCE7;--low-ink:#166534;--mod:#FBBF24;--mod-soft:#FEF3C7;--mod-ink:#92400E;--high:#EF4444;--high-soft:#FEE2E2;--high-ink:#991B1B;
--r-card:16px;--r-ctl:10px;--sh-xs:0 1px 2px rgb(28 25 23/.05);--sh-card:0 1px 2px rgb(28 25 23/.04),0 4px 16px rgb(28 25 23/.06);--sh-raised:0 2px 4px rgb(28 25 23/.04),0 12px 28px rgb(28 25 23/.1);--sh-overlay:0 24px 64px rgb(28 25 23/.22);--sh-pin:0 2px 6px rgb(28 25 23/.25)}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:"IBM Plex Sans","IBM Plex Sans Thai",system-ui,sans-serif;color:var(--ink);background:#E8E6E3;line-height:1.625;-webkit-font-smoothing:antialiased;padding:80px}
.board-title{font-size:44px;font-weight:700;margin-bottom:8px}.board-sub{color:var(--ink-muted);margin-bottom:64px;max-width:900px}
.board-row{display:flex;gap:120px;align-items:flex-start;margin-bottom:140px}
.row-title{font-size:28px;font-weight:700;margin:0 0 32px;padding-top:8px;border-top:2px solid #D6D3D1}
.frame-wrap{flex:none}.frame-label{font-size:18px;font-weight:600;margin-bottom:12px}.frame-label span{color:var(--ink-subtle);font-weight:500}.frame-note{font-size:14px;color:var(--ink-muted);margin:-6px 0 12px;max-width:600px}
.frame{background:var(--canvas);position:relative;overflow:hidden;box-shadow:0 2px 10px rgb(0 0 0/.08);display:flex;flex-direction:column}
ul{list-style:none}b,.strong{font-weight:600}.ink{color:var(--ink)}.muted{color:var(--ink-muted)}.subtle{color:var(--ink-subtle)}.block{display:block}.center{text-align:center;align-items:center}
.sm{font-size:14px;line-height:22px}.xs{font-size:12px;line-height:18px}.mono{font-family:"IBM Plex Mono",ui-monospace,monospace}.tab-num{font-variant-numeric:tabular-nums}
.h1{font-size:30px;line-height:40px;font-weight:700;letter-spacing:-.01em}.h1m{font-size:26px;line-height:36px;font-weight:700}.h2{font-size:22px;line-height:32px;font-weight:600}.h3{font-size:18px;line-height:28px;font-weight:600}
.display{font-size:40px;line-height:52px;font-weight:700;letter-spacing:-.01em}.display-m{font-size:30px;line-height:40px;font-weight:700}
.row{display:flex;align-items:center}.between{justify-content:space-between}.end{justify-content:flex-end}.wrap{flex-wrap:wrap}.gap4{gap:4px}.gap6{gap:6px}.gap8{gap:8px}.gap12{gap:12px}.gap16{gap:16px}.gap24{gap:24px}
.end-items{align-items:flex-end}.flex1{flex:1}.minw0{min-width:0}.trunc{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ml12{margin-left:12px}.mt8{margin-top:8px}.mt24{margin-top:24px}.mb12{margin-bottom:12px}
.stack4>*+*{margin-top:4px}.stack8>*+*{margin-top:8px}.stack12>*+*{margin-top:12px}.stack16>*+*{margin-top:16px}.w420{width:520px}
.nowrap-x{display:flex;overflow:hidden;white-space:nowrap;max-width:100%}
.ic{flex:none}
.card{background:var(--surface);border-radius:var(--r-card);box-shadow:var(--sh-card)}.clip{overflow:hidden}.pad20{padding:20px}.pad24{padding:24px}
.grid{display:grid;gap:24px}.g1{grid-template-columns:1fr;gap:16px}.g3{grid-template-columns:repeat(3,1fr)}.g4{grid-template-columns:repeat(4,1fr);gap:12px}.g5{grid-template-columns:repeat(5,1fr);gap:12px}
.link{color:var(--primary);font-weight:600}
/* top bar */
.topbar{background:rgb(255 255 255/.95);border-bottom:1px solid var(--border)}.topbar-in{height:64px;max-width:1240px;margin:0 auto;padding:0 32px;display:flex;align-items:center;justify-content:space-between}.topbar-in.m{padding:0 16px}
.brand{display:flex;align-items:center;gap:10px;font-weight:700}.mark{width:32px;height:32px;border-radius:10px;background:var(--brand);color:#1C1917;display:grid;place-items:center;font-size:18px}.word{font-size:17px}.word b{color:var(--brand)}
.tag-suffix{margin-left:4px;background:var(--surface-2);color:var(--ink-muted);border-radius:999px;padding:2px 8px;font-size:12px;font-weight:600}
.navrow{display:flex;gap:4px}.navpill{display:flex;align-items:center;gap:8px;height:40px;padding:0 16px;border-radius:999px;font-size:15px;font-weight:500;color:var(--ink-muted)}.navpill.on{background:var(--primary-soft);color:var(--primary-soft-ink)}
.credit{font-size:14px;padding:0 12px}.credit b{font-size:16px;font-weight:700}.avatar{width:40px;height:40px;border-radius:999px;background:var(--primary-soft);color:var(--primary-soft-ink);display:grid;place-items:center;font-size:13px;font-weight:700}
.tabbar{position:absolute;left:0;right:0;bottom:0;height:64px;background:#fff;border-top:1px solid var(--border);display:grid;grid-template-columns:repeat(3,1fr)}.tabbar.c4{grid-template-columns:repeat(4,1fr)}
.tab{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:12px;font-weight:600;color:var(--ink-muted);position:relative}.tab.on{color:var(--primary)}.tab.on:before{content:"";position:absolute;top:0;left:28px;right:28px;height:3px;border-radius:0 0 999px 999px;background:var(--brand)}
.page{max-width:1240px;width:100%;margin:0 auto;padding:40px 32px 48px;display:flex;flex-direction:column;gap:48px}.page.m{padding:24px 16px 96px;gap:24px}
.page.admin{gap:24px;padding:32px 24px}.page.m.admin{padding:24px 16px 96px}
.foot{border-top:1px solid var(--border);padding:24px 32px;display:flex;justify-content:space-between;font-size:14px;color:var(--ink-subtle);max-width:1240px;width:100%;margin:0 auto}
/* hero & map */
.hero{display:flex;justify-content:space-between;align-items:flex-end;gap:32px;flex-wrap:wrap}.hero.m{display:block}.hero.m .legend{margin-top:12px}
.live{display:flex;align-items:center;gap:8px;color:var(--ink-muted);font-weight:500;margin-bottom:8px}.dot{width:10px;height:10px;border-radius:999px;display:inline-block}.dot.green{background:var(--low)}.dot.grey{background:var(--ink-subtle)}
.legend{display:flex;gap:16px;flex-wrap:wrap;font-size:14px;color:var(--ink-muted)}.legend li{display:flex;align-items:center;gap:6px}
.map-grid{display:grid;grid-template-columns:8fr 4fr;gap:24px}.map-card{overflow:hidden;min-height:520px;display:flex}.map-card.m{min-height:0;aspect-ratio:4/3}
.map{position:relative;flex:1;background:#EEF0EA}.map-bg{position:absolute;inset:0;width:100%;height:100%}
.pin{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center}.pin-dot{width:44px;height:44px;border-radius:999px;background:#fff;box-shadow:var(--sh-pin);display:grid;place-items:center}
.pin.sel .pin-dot{outline:3px solid var(--ink);transform:scale(1.1)}.pin-label{margin-top:6px;white-space:nowrap;background:#fff;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:600;box-shadow:var(--sh-pin)}
.map-chip{position:absolute;left:12px;top:12px;background:rgb(255 255 255/.95);border-radius:999px;padding:4px 12px;font-size:12px;font-weight:500;color:var(--ink-muted);box-shadow:var(--sh-xs)}
.blist{display:flex;flex-direction:column}.blist-head{padding:20px;border-bottom:1px solid var(--border)}.blist-head>*+*{margin-top:12px}.brows{padding:8px;flex:1}
.brow{padding:12px;border-radius:var(--r-ctl);display:flex;flex-direction:column;gap:8px}.brow.on{background:var(--primary-soft);box-shadow:inset 0 0 0 1px rgb(194 65 12/.4)}.blist-foot{border-top:1px solid var(--border);padding:12px;text-align:center}
.near{display:flex;gap:12px;align-items:center;background:var(--primary-soft);color:var(--primary-soft-ink);border-radius:var(--r-ctl);padding:12px}
.badge{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 10px;border-radius:999px;font-size:13px;font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums}
.badge.low{background:var(--low-soft);color:var(--low-ink)}.badge.moderate{background:var(--mod-soft);color:var(--mod-ink)}.badge.high{background:var(--high-soft);color:var(--high-ink)}.badge.solid{background:#fff;color:var(--ink);box-shadow:var(--sh-xs)}
.badge.closed{background:var(--surface-2);color:var(--ink-muted);height:28px}
.meter{display:block;height:4px;border-radius:999px;background:var(--surface-2);overflow:hidden;width:100%}.fill{display:block;height:100%;border-radius:999px}.fill.low{background:var(--low)}.fill.moderate{background:var(--mod)}.fill.high{background:var(--high)}
/* lists, venue */
.prows>li+li{border-top:1px solid var(--border)}.prow{display:flex;align-items:center;gap:16px;padding:16px}.sm-thumb{width:112px;height:72px;border-radius:var(--r-ctl);flex:none}.tr{text-align:right}.tr .sm{margin-top:4px}
.page.m .sm-thumb{width:80px;height:64px}.page.m .prow{padding:12px;gap:12px}
.xlink{padding:24px;display:flex;flex-direction:column;gap:8px}.xicon{width:44px;height:44px;border-radius:var(--r-ctl);background:var(--primary-soft);color:var(--primary-soft-ink);display:grid;place-items:center;margin-bottom:4px}
.thumb{position:relative;overflow:hidden;aspect-ratio:16/10}.scene{position:absolute;inset:0;width:100%;height:100%}.illus-tag{position:absolute;right:12px;bottom:12px;background:rgb(255 255 255/.9);border-radius:6px;padding:2px 8px;font-size:11px;font-weight:600;color:var(--ink-muted)}
.venue{position:relative;overflow:hidden;display:flex;flex-direction:column;height:100%}.ov-tl{position:absolute;left:12px;top:12px}.ov-tr{position:absolute;right:12px;top:12px;background:rgb(255 255 255/.95);border-radius:999px;padding:2px 10px;font-size:12px;font-weight:600;color:var(--ink-muted);box-shadow:var(--sh-xs)}
.venue-body{padding:20px;display:flex;flex-direction:column;gap:12px;flex:1}.amen{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 8px;border-radius:6px;background:var(--surface-2);font-size:12px;font-weight:500;color:var(--ink-muted)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 20px;border-radius:var(--r-ctl);font-size:15px;font-weight:600;white-space:nowrap}
.btn.primary{background:var(--primary);color:#fff;box-shadow:var(--sh-xs)}.btn.secondary{background:#fff;color:var(--ink);border:1px solid var(--border-strong);box-shadow:var(--sh-xs)}.btn.ghost{color:var(--ink-muted)}.btn.danger{background:var(--danger);color:#fff}
.btn.block{width:100%;margin-top:auto}.btn.disabled{opacity:.45}.btn.lg{min-height:56px}.btn.busy:before{content:"";width:14px;height:14px;border-radius:999px;border:2px solid rgb(255 255 255/.4);border-top-color:#fff}
.search{display:flex;align-items:center;gap:12px;height:48px;padding:0 16px;border:1px solid var(--border-strong);border-radius:var(--r-ctl);background:#fff;color:var(--ink-subtle);box-shadow:var(--sh-xs)}
.seg{display:inline-flex;background:var(--surface-2);border-radius:var(--r-ctl);padding:4px;gap:2px}.seg-i{padding:8px 16px;border-radius:8px;font-size:14px;font-weight:600;color:var(--ink-muted);white-space:nowrap}.seg-i.on{background:#fff;color:var(--ink);box-shadow:var(--sh-xs)}.cnt{margin-left:6px;color:var(--ink-muted)}
.chip{display:inline-flex;align-items:center;gap:6px;height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--border);background:#fff;font-size:14px;font-weight:500;color:var(--ink-muted);white-space:nowrap;flex:none}
.chip.on{background:var(--primary-soft);color:var(--primary-soft-ink);border-color:rgb(194 65 12/.4)}
.select{display:flex;align-items:center;gap:8px;color:var(--ink-muted)}.sel-box{border:1px solid var(--border-strong);border-radius:var(--r-ctl);padding:8px 12px;background:#fff;color:var(--ink)}
/* drawer */
.under{position:relative;flex:1;min-height:0;overflow:hidden}.scrim{position:absolute;inset:0;background:rgb(12 10 9/.5)}
.drawer{position:absolute;top:0;right:0;bottom:0;width:500px;background:#fff;box-shadow:var(--sh-overlay);display:flex;flex-direction:column}
.drawer.m{position:relative;width:100%;flex:1;box-shadow:none}
.dr-head{padding:20px 24px 16px;border-bottom:1px solid var(--border)}.dr-head>*+*{margin-top:16px}.iconbtn{width:44px;height:44px;display:grid;place-items:center;color:var(--ink-muted)}
.dr-body{flex:1;padding:24px;display:flex;flex-direction:column;gap:16px;overflow:hidden}.dr-foot{border-top:1px solid var(--border);padding:16px 24px;display:flex;flex-direction:column;gap:12px}
.drawer.m .dr-head,.drawer.m .dr-body,.drawer.m .dr-foot{padding-left:16px;padding-right:16px}
.label{font-size:14px;font-weight:600;margin-bottom:-4px}
.day{display:flex;flex-direction:column;align-items:center;min-width:60px;padding:8px;border-radius:var(--r-ctl);border:1px solid var(--border);flex:none}.day b{font-size:18px;line-height:28px}.day .xs{color:var(--ink-muted)}.day.on{background:var(--primary);border-color:var(--primary);color:#fff}.day.on .xs{color:#fff}
.slots{display:grid;gap:8px}.slots.c4{grid-template-columns:repeat(4,1fr)}.slots.c3{grid-template-columns:repeat(3,1fr)}
.slot{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:56px;border:1px solid var(--border);border-radius:var(--r-ctl);font-size:14px}.slot .xs{color:var(--low-ink)}
.slot.on{background:var(--primary);border-color:var(--primary);color:#fff}.slot.on .xs{color:#fff}.slot.dis{background:var(--surface-2) repeating-linear-gradient(135deg,transparent 0 5px,rgb(120 113 108/.18) 5px 6px);color:var(--ink-subtle)}.slot.dis .xs{color:var(--ink-subtle)}
.stepper{display:flex;align-items:center;gap:8px}.step{display:flex;align-items:center;gap:8px;font-size:14px;white-space:nowrap}.sdot{width:28px;height:28px;border-radius:999px;display:grid;place-items:center;font-weight:700;font-size:13px;border:2px solid var(--border-strong);color:var(--ink-muted)}
.step.done .sdot{background:var(--primary);border-color:var(--primary);color:#fff}.step.cur .sdot{border-color:var(--primary);color:var(--primary)}.step.cur .slab{font-weight:700}.step.up .slab,.step.done .slab{color:var(--ink-muted)}
.sline{flex:1;height:2px;background:var(--border-strong);min-width:16px}.sline.done{background:var(--primary)}
.drawer.m .slab{display:none}.drawer.m .step.cur .slab{display:inline}
.zone{display:flex;align-items:center;gap:16px;padding:16px;border:1px solid var(--border);border-radius:var(--r-card)}.zone.on{border-color:var(--primary);background:var(--primary-soft);box-shadow:0 0 0 1px var(--primary)}
.radio{width:20px;height:20px;border-radius:999px;border:2px solid var(--border-strong);flex:none;display:grid;place-items:center}.radio.on{border-color:var(--primary)}.radio.on:after{content:"";width:10px;height:10px;border-radius:999px;background:var(--primary)}
.demo{display:inline-flex;align-items:center;height:24px;padding:0 8px;border-radius:6px;border:1px dashed var(--border-strong);font-size:12px;font-weight:500;color:var(--ink-muted);white-space:nowrap}
.seatmap{background:var(--surface-2);border-radius:var(--r-card);padding:16px}.seats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;justify-items:center;margin-top:12px}
.seat{position:relative;width:56px;height:56px;border-radius:var(--r-ctl);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-family:"IBM Plex Mono",monospace;font-size:12px;font-weight:600}
.seat.available{border:1.5px solid var(--low);background:#fff}.seat.selected{border:1.5px solid var(--primary);background:var(--primary);color:#fff;box-shadow:var(--sh-raised)}
.seat.unavailable{border:1px solid var(--border);color:var(--ink-subtle);background:var(--surface-2) repeating-linear-gradient(135deg,transparent 0 5px,rgb(120 113 108/.18) 5px 6px)}
.seat.reserved{background:#FEF3C7;color:#92400E}.seat.occupied{background:#E7E5E4}.seat.break{background:#E7E5E4;border:1px dashed var(--ink-subtle)}.seat.alert{background:#DC2626;color:#fff}
.plug{position:absolute;top:3px;right:3px;opacity:.7;display:flex}
.seat-mini{width:20px;height:20px;border-radius:6px;display:grid;place-items:center}.seat-mini.available{border:1.5px solid var(--low)}.seat-mini.selected{background:var(--primary);color:#fff}.seat-mini.unavailable{background:var(--surface-2);border:1px solid var(--border);color:var(--ink-subtle)}
.seat-mini.reserved{background:#FEF3C7;color:#92400E}.seat-mini.occupied{background:#E7E5E4}.seat-mini.break{background:#E7E5E4;border:1px dashed var(--ink-subtle)}.seat-mini.alert{background:#DC2626;color:#fff}
.seat-id{font-size:15px;font-weight:600;color:var(--ink)}
.callout{display:flex;gap:12px;padding:14px 16px;border-radius:var(--r-card);align-items:flex-start}.callout.primary{background:var(--primary-soft);color:var(--primary-soft-ink)}.callout.neutral{background:var(--surface-2);color:var(--ink-muted)}
.callout.warning{background:var(--warning-soft);color:#92400E}.callout.danger{background:var(--danger-soft);color:var(--danger);align-items:center}
/* pass */
.pass{overflow:hidden}.pass-bar{height:6px;background:var(--brand)}.pass-in{padding:28px;display:grid;grid-template-columns:1fr auto;gap:32px;align-items:center}.pass.m .pass-in{grid-template-columns:1fr;padding:20px;gap:24px}
.status{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 10px;border-radius:999px;font-size:13px;font-weight:600}.status.ok{background:var(--success-soft);color:var(--success)}.status.in{background:var(--primary-soft);color:var(--primary-soft-ink)}
.status.wait{background:var(--warning-soft);color:#92400E}.status.off{background:var(--surface-2);color:var(--ink-muted)}.status.done{background:var(--surface-2);color:var(--ink)}
.ring{position:relative;width:128px;height:128px;flex:none;display:grid;place-items:center}.ring svg{position:absolute;inset:0;width:100%;height:100%}.ring-t{position:relative;font-size:28px;font-weight:700}
.qr-col{display:flex;flex-direction:column;align-items:center;gap:8px}.qr-tile{background:#fff;padding:12px;border-radius:var(--r-card);box-shadow:var(--sh-xs),0 0 0 1px var(--border)}.qr{display:block}
.two{display:grid;grid-template-columns:1fr 380px;gap:24px;align-items:start}.divide>li+li{border-top:1px solid var(--border)}.brow2{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 0}
.gauge{position:relative;width:220px;margin:0 auto}.gauge svg{width:100%;display:block}.gauge-t{position:absolute;left:0;right:0;bottom:4px;text-align:center}.gauge-t b{font-size:40px;line-height:44px;font-weight:700;display:block}
.thr{background:var(--surface-2);border-radius:var(--r-ctl);padding:8px;color:var(--ink-muted)}.thr.on{background:var(--success-soft);color:var(--success)}
/* admin */
.admin-wrap{display:flex;flex:1}.rail{width:240px;flex:none;background:#fff;border-right:1px solid var(--border);display:flex;flex-direction:column}.rail-top{height:64px;display:flex;align-items:center;padding:0 20px}
.rail-nav{padding:16px 12px;flex:1}.rail-nav>*+*{margin-top:4px}.rail-i{display:flex;align-items:center;gap:12px;min-height:44px;padding:0 12px;border-radius:var(--r-ctl);font-size:15px;font-weight:500;color:var(--ink-muted)}.rail-i.on{background:var(--primary-soft);color:var(--primary-soft-ink)}
.rail-foot{border-top:1px solid var(--border);padding:12px}.admin-main{flex:1;display:flex;flex-direction:column;min-width:0}.admin-top{height:64px;border-bottom:1px solid var(--border);background:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 24px}
.admin-main .page{max-width:1400px}
.kpi{display:flex;align-items:center;gap:12px;padding:16px}.kpi-ic{width:40px;height:40px;border-radius:var(--r-ctl);display:grid;place-items:center;flex:none}.kpi-n{font-size:24px;line-height:32px;font-weight:700;display:block}
.c-low{background:var(--low-soft);color:var(--low-ink)}.c-res{background:#FEF3C7;color:#92400E}.c-occ{background:#E7E5E4}.c-brk{background:var(--surface-2)}.c-alert{background:var(--danger-soft);color:var(--danger)}
.mon-grid{display:grid;grid-template-columns:1fr 380px;gap:24px;align-items:start}.seat-floor{background:var(--surface-2);border-radius:var(--r-card);padding:16px;display:grid;grid-template-columns:repeat(8,1fr);gap:12px;justify-items:center}
.pk{color:var(--primary);display:flex}.bdg{display:inline-flex;align-items:center;height:26px;padding:0 10px;border-radius:999px;font-size:13px;font-weight:600}.bdg.danger{background:var(--danger-soft);color:var(--danger)}
.alert-i{display:flex;align-items:center;gap:12px;padding:14px 0}.aic{width:40px;height:40px;border-radius:var(--r-ctl);display:grid;place-items:center;flex:none}.aic.lg{width:48px;height:48px}.aic.hog{background:var(--danger-soft);color:var(--danger)}.aic.wait{background:var(--warning-soft);color:var(--warning)}
.ghead{display:flex;align-items:center;justify-content:space-between;padding:12px 24px;border-bottom:1px solid var(--border);font-size:15px;font-weight:600}.px{padding:0 24px}.page.m .px{padding:0 16px}.page.m .ghead{padding:12px 16px}
.dialog{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:440px;max-width:calc(100% - 32px);padding:24px;box-shadow:var(--sh-overlay);display:flex;flex-direction:column;gap:16px}
.heat{width:100%;table-layout:fixed;border-collapse:separate;border-spacing:4px;font-size:14px}.heat th{font-weight:500;color:var(--ink-muted)}.heat .zl{text-align:left;padding-right:8px;font-weight:500;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.heat td{height:40px;border-radius:6px;text-align:center;font-weight:600;font-variant-numeric:tabular-nums}
.hx0{background:#FFF7ED;color:#7C2D12}.hx1{background:#FED7AA;color:#7C2D12}.hx2{background:#FB923C;color:#431407}.hx3{background:#C2410C;color:#fff}.hx4{background:#7C2D12;color:#fff}
.sw{width:24px;height:12px;border-radius:3px;display:inline-block}.kpi-big{font-size:28px;line-height:36px;font-weight:700;margin-top:4px}
/* component sheet */
.sheet{gap:40px}.cs{background:#fff;border-radius:var(--r-card);padding:24px;box-shadow:var(--sh-card)}.cs-t{font-size:14px;font-weight:600;color:var(--ink-muted);margin-bottom:16px;text-transform:none}
.empty{padding:32px 24px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px;color:var(--ink-subtle)}.empty b{color:var(--ink)}
.toast{display:flex;align-items:center;gap:12px;background:var(--ink);color:var(--canvas);border-radius:var(--r-card);padding:8px 8px 8px 16px;box-shadow:var(--sh-overlay);align-self:start}.undo{color:var(--brand);font-weight:700;font-size:14px;padding:0 12px;min-height:44px;display:flex;align-items:center;gap:4px}.op{opacity:.7;font-weight:500}
.sk{background:var(--surface-2);border-radius:8px}
.cs .stack8{display:flex;flex-direction:column;align-items:flex-start;gap:8px}.cs .stack8>*+*{margin-top:0}.cs .stack8.center{align-items:center}.cs .grid{align-items:start}
'''

def board():
    rows = []
    rows.append(('1 · Landing `/` — campus crowd map', [
        frame('Desktop / Landing — open', 1440, landing_desktop(), note='Hero question, live map (SVG fallback shown; Google Maps when VITE_GOOGLE_MAPS_API_KEY is set), synced building list, one filled CTA in the list.'),
        frame('Mobile / Landing — open', 390, landing_mobile(), note='Map 4:3 above the list; pin labels only on the selected pin; bottom tab bar.')]))
    rows.append(('2 · Landing `/` — closed hours (outside 08:00–20:00)', [
        frame('Desktop / Landing — closed', 1440, landing_desktop(True), note='No live % at night: grey pins, ปิดอยู่ pills, capacity instead of crowd, legend and "nearest" hidden, link to book ahead.'),
        frame('Mobile / Landing — closed', 390, landing_mobile(True))]))
    rows.append(('3 · Booking `/book` + BookingDrawer', [
        frame('Desktop / Book — grid', 1440, topbar_desktop(1) + book_desktop_grid(), note='Search, type tabs, amenity chips, sort. Only the first card has a filled CTA.'),
        frame('Mobile / Book — grid', 390, book_mobile())]))
    rows.append(('4 · BookingDrawer states (step 1 → 2 → 3)', [
        frame('Desktop / Drawer — step 1 date & slot', 1440, book_desktop_drawer(1), h=900),
        frame('Desktop / Drawer — step 3 seat & confirm', 1440, book_desktop_drawer(3), h=900, note='Footer summary on its own line with the full seat ID in Plex Mono; rules callout with pilot note right above confirm.')]))
    rows.append(('4b · BookingDrawer on mobile (full-screen sheet)', [
        frame('Mobile / Drawer — step 1', 390, drawer(1, True), h=844),
        frame('Mobile / Drawer — step 2 zone', 390, drawer(2, True), h=844),
        frame('Mobile / Drawer — step 3 seat', 390, drawer(3, True), h=844)]))
    rows.append(('5 · My bookings `/my-bookings` — Active Pass & QR check-in', [
        frame('Desktop / My bookings — check-in open', 1440, mybookings_desktop(), note='Pass phase "checkin": countdown ring in KMUTT Orange, QR seatsense:checkin:<id>, primary เช็กอิน.'),
        frame('Mobile / My bookings', 390, mybookings_mobile())]))
    rows.append(('6 · Staff `/admin`', [
        frame('Desktop / Admin — Live Floor Monitor', 1440, admin_shell(0, floor_monitor())),
        frame('Desktop / Admin — Patrol + release confirm', 1440, admin_shell(1, patrol(dialog=True)), h=1040, note='Presence check before release; the dialog states the student penalty; then 5 s undo.'),
        frame('Mobile / Admin — Patrol', 390, admin_shell(1, patrol(mobile=True), mobile=True))]))
    rows.append(('6b · Staff analytics', [frame('Desktop / Admin — Analytics', 1440, admin_shell(3, analytics()))]))
    rows.append(('7 · Components, variants & states', [frame('Components / Variants & states', 1440, components_sheet())]))
    body = ''.join(f'<h2 class="row-title">{t}</h2><div class="board-row">{"".join(fs)}</div>' for t, fs in rows)
    return f'''<!DOCTYPE html>
<html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Seatsense — Figma screens artboard</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500;600&family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Sans+Thai:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>{CSS}</style></head>
<body><h1 class="board-title">Seatsense (seat.kmutt) — UX/UI screens</h1>
<p class="board-sub">Static, high-fidelity mirror of the React app in client/src (light theme, sample data, 2026-12-06). Every frame is a &lt;section data-name&gt; sized to its device width — import with the html.to.design plugin (Import → Code/File). Tokens: docs/figma-handoff/figma-tokens.json. Guide: docs/figma-handoff/UX_UI_PRESENTATION_GUIDE.md.</p>
{body}</body></html>'''

open(OUT, 'w', encoding='utf-8').write(board())
print('ok')
