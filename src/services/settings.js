// App-wide feature switches (table app_settings). Unknown keys are refused, so a typo in a
// request can never create a setting the code does not read.

export const SETTING_DEFAULTS = {
  credit_score_enabled: true,
};

/** Every setting, with defaults for rows that are missing. */
export async function getSettings(db) {
  const { rows } = await db.query('SELECT key, value FROM app_settings WHERE key = ANY($1::text[])', [Object.keys(SETTING_DEFAULTS)]);
  const settings = { ...SETTING_DEFAULTS };
  for (const row of rows) settings[row.key] = row.value;
  return settings;
}

export async function isCreditScoreEnabled(db) {
  return (await getSettings(db)).credit_score_enabled === true;
}

/** Validates and saves `changes` ({ key: value }); returns the full settings. */
export async function updateSettings(db, changes, userId) {
  const entries = Object.entries(changes ?? {});
  if (!entries.length) return { error: 'ไม่มีการเปลี่ยนแปลง' };
  for (const [key, value] of entries) {
    if (!(key in SETTING_DEFAULTS)) return { error: `ไม่รู้จักการตั้งค่า ${key}` };
    if (typeof value !== typeof SETTING_DEFAULTS[key]) return { error: `ค่าของ ${key} ไม่ถูกต้อง` };
  }
  for (const [key, value] of entries) {
    await db.query(
      `INSERT INTO app_settings (key, value, updated_by, updated_at) VALUES ($1, $2::jsonb, $3, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`,
      [key, JSON.stringify(value), userId],
    );
  }
  return { settings: await getSettings(db) };
}
