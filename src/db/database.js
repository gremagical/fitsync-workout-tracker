import Dexie from 'dexie';
import { calculateSessionCalories } from '../utils/calories';
import { APP_CONFIG, APP_ROLE } from '../config/appFlavor';

export const db = new Dexie(APP_CONFIG.dbName);

db.version(1).stores({
  settings: 'key',
  profiles: '++id, &uid, name, createdAt',
  exercises: '++id, &uid, name, category',
  cardioTypes: '++id, &uid, name, isTreadmill',
  sessions: '++id, syncKey, profileUid, date, attendance, readOnly, [profileUid+date], [profileUid+syncKey]'
});

export function makeUid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

const INITIAL_EXERCISES = [
  { uid: 'ex_bench', name: 'Bench Press', category: 'Chest' },
  { uid: 'ex_squat', name: 'Back Squat', category: 'Legs' },
  { uid: 'ex_deadlift', name: 'Deadlift', category: 'Back' },
  { uid: 'ex_ohp', name: 'Overhead Press', category: 'Shoulders' },
  { uid: 'ex_latpull', name: 'Lat Pulldown', category: 'Back' },
  { uid: 'ex_dbcurl', name: 'Dumbbell Curl', category: 'Arms' }
];

const INITIAL_CARDIO_TYPES = [
  { uid: 'cd_treadmill', name: 'Treadmill', isTreadmill: true, met: 7.0 },
  { uid: 'cd_bike', name: 'Sepeda Statis', isTreadmill: false, met: 6.8 },
  { uid: 'cd_run', name: 'Lari', isTreadmill: false, met: 8.5 },
  { uid: 'cd_walk', name: 'Jalan Kaki', isTreadmill: false, met: 3.8 }
];

db.on('populate', async () => {
  await db.settings.put({
    key: 'app_meta',
    role: null, // 'coach' | 'client'
    activeProfileUid: null,
    createdAt: new Date().toISOString()
  });
  await db.exercises.bulkAdd(INITIAL_EXERCISES);
  await db.cardioTypes.bulkAdd(INITIAL_CARDIO_TYPES);
});

// Minta persistent storage agar Safari iOS / Mobile Browser tidak menghapus IndexedDB
export async function ensurePersistentStorage() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      await navigator.storage.persist();
    }
  } catch {
    // Abaikan bila tidak didukung
  }
}

export async function getAppMeta() {
  const meta = await db.settings.get('app_meta');
  if (meta) return meta;
  const fresh = {
    key: 'app_meta',
    role: null,
    activeProfileUid: null,
    createdAt: new Date().toISOString()
  };
  await db.settings.put(fresh);
  return fresh;
}

export async function completeOnboarding(role, firstProfile) {
  const uid = makeUid('prof');
  const now = new Date().toISOString();
  const profileRecord = {
    uid,
    name: String(firstProfile.name || 'Pengguna').trim(),
    heightCm: Math.max(50, Math.min(260, Number(firstProfile.heightCm) || 170)),
    weightKg: Math.max(20, Math.min(350, Number(firstProfile.weightKg) || 65)),
    age: Math.max(8, Math.min(100, Number(firstProfile.age) || 25)),
    createdAt: now,
    updatedAt: now
  };

  await db.transaction('rw', db.settings, db.profiles, db.exercises, db.cardioTypes, async () => {
    const exCount = await db.exercises.count();
    if (exCount === 0) await db.exercises.bulkAdd(INITIAL_EXERCISES);
    const cdCount = await db.cardioTypes.count();
    if (cdCount === 0) await db.cardioTypes.bulkAdd(INITIAL_CARDIO_TYPES);

    await db.profiles.add(profileRecord);
    await db.settings.put({
      key: 'app_meta',
      role,
      activeProfileUid: uid,
      createdAt: now
    });
  });

  return profileRecord;
}

export async function switchAppRole(newRole) {
  const meta = await getAppMeta();
  let activeUid = meta.activeProfileUid;
  if (!activeUid) {
    const first = await db.profiles.toCollection().first();
    activeUid = first?.uid || null;
  }
  await db.settings.put({
    ...meta,
    key: 'app_meta',
    role: newRole,
    activeProfileUid: activeUid
  });
}

export async function setActiveProfile(profileUid) {
  const meta = await getAppMeta();
  await db.settings.put({
    ...meta,
    key: 'app_meta',
    activeProfileUid: profileUid
  });
}

export async function upsertProfile(profileData) {
  const name = String(profileData.name || '').trim();
  if (!name) throw new Error('Nama profil wajib diisi.');

  const cleanMetrics = {
    name,
    heightCm: Math.max(50, Math.min(260, Number(profileData.heightCm) || 170)),
    weightKg: Math.max(20, Math.min(350, Number(profileData.weightKg) || 65)),
    age: Math.max(8, Math.min(100, Number(profileData.age) || 25)),
    ...(profileData.avatarDataUrl !== undefined ? { avatarDataUrl: profileData.avatarDataUrl } : {}),
    updatedAt: new Date().toISOString()
  };

  if (profileData.uid) {
    const existing = await db.profiles.where('uid').equals(profileData.uid).first();
    if (existing) {
      await db.profiles.update(existing.id, cleanMetrics);
      return { ...existing, ...cleanMetrics };
    }
  }

  const uid = profileData.uid || makeUid('prof');
  const created = {
    uid,
    ...cleanMetrics,
    createdAt: new Date().toISOString()
  };
  const id = await db.profiles.add(created);
  const meta = await getAppMeta();
  if (!meta.activeProfileUid) {
    await setActiveProfile(uid);
  }
  return { ...created, id };
}

export async function deleteProfile(profileUid) {
  const totalProfiles = await db.profiles.count();
  if (totalProfiles <= 1) {
    throw new Error('Minimal harus ada 1 profil pengguna tersimpan.');
  }

  await db.transaction('rw', db.profiles, db.sessions, db.settings, async () => {
    await db.profiles.where('uid').equals(profileUid).delete();
    await db.sessions.where('profileUid').equals(profileUid).delete();
    const meta = await db.settings.get('app_meta');
    if (meta?.activeProfileUid === profileUid) {
      const remaining = await db.profiles.toCollection().first();
      await db.settings.put({
        ...meta,
        activeProfileUid: remaining?.uid || null
      });
    }
  });
}

// Custom Exercise Variations CRUD (Tanpa batasan daftar bawaan — semua bebas dibuat, diedit, dihapus)
export async function upsertExercise({ uid, name, category, renameHistory = true }) {
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('Nama variasi gerakan wajib diisi.');
  const cleanCat = String(category || 'Custom').trim() || 'Custom';

  if (uid) {
    const existing = await db.exercises.where('uid').equals(uid).first();
    if (existing) {
      const oldName = existing.name;
      await db.exercises.update(existing.id, { name: cleanName, category: cleanCat });
      if (renameHistory && oldName !== cleanName) {
        const editableSessions = await db.sessions.filter((s) => !s.readOnly).toArray();
        for (const ses of editableSessions) {
          let changed = false;
          const updatedWeights = (ses.weights || []).map((w) => {
            if (w.exerciseName === oldName) {
              changed = true;
              return { ...w, exerciseName: cleanName };
            }
            return w;
          });
          if (changed) {
            await db.sessions.update(ses.id, { weights: updatedWeights });
          }
        }
      }
      return { ...existing, name: cleanName, category: cleanCat };
    }
  }

  const bySameName = await db.exercises
    .filter((e) => e.name.toLowerCase() === cleanName.toLowerCase())
    .first();
  if (bySameName) {
    await db.exercises.update(bySameName.id, { category: cleanCat });
    return { ...bySameName, category: cleanCat };
  }

  const newItem = { uid: makeUid('ex'), name: cleanName, category: cleanCat };
  const id = await db.exercises.add(newItem);
  return { ...newItem, id };
}

export async function deleteExercise(uid) {
  await db.exercises.where('uid').equals(uid).delete();
}

// Custom Cardio Types CRUD
export async function upsertCardioType({ uid, name, isTreadmill, met }) {
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('Nama jenis kardio wajib diisi.');
  const cleanMet = Math.max(1.5, Math.min(20, Number(met) || 6.5));
  const tmFlag = Boolean(isTreadmill);

  if (uid) {
    const existing = await db.cardioTypes.where('uid').equals(uid).first();
    if (existing) {
      await db.cardioTypes.update(existing.id, {
        name: cleanName,
        isTreadmill: tmFlag,
        met: cleanMet
      });
      return { ...existing, name: cleanName, isTreadmill: tmFlag, met: cleanMet };
    }
  }

  const bySameName = await db.cardioTypes
    .filter((c) => c.name.toLowerCase() === cleanName.toLowerCase())
    .first();
  if (bySameName) {
    await db.cardioTypes.update(bySameName.id, { isTreadmill: tmFlag, met: cleanMet });
    return { ...bySameName, isTreadmill: tmFlag, met: cleanMet };
  }

  const newItem = { uid: makeUid('cd'), name: cleanName, isTreadmill: tmFlag, met: cleanMet };
  const id = await db.cardioTypes.add(newItem);
  return { ...newItem, id };
}

export async function deleteCardioType(uid) {
  const count = await db.cardioTypes.count();
  if (count <= 1) throw new Error('Minimal sisakan 1 jenis kardio.');
  await db.cardioTypes.where('uid').equals(uid).delete();
}

// Workout Sessions & Daily Attendance CRUD (Dengan Proteksi Read-Only untuk Client)
export async function saveWorkoutSession(sessionData, options = {}) {
  const allowOverwriteReadOnly = Boolean(options.allowOverwriteReadOnly);

  let existing = null;
  if (sessionData.id) {
    existing = await db.sessions.get(sessionData.id);
  } else if (sessionData.syncKey && sessionData.profileUid) {
    existing = await db.sessions
      .where('[profileUid+syncKey]')
      .equals([sessionData.profileUid, sessionData.syncKey])
      .first();
  }

  if (existing && existing.readOnly && !allowOverwriteReadOnly) {
    throw new Error('Sesi ini berstatus Read-Only (kiriman Coach/PT) dan tidak dapat diubah.');
  }

  const profile = await db.profiles.where('uid').equals(sessionData.profileUid).first();
  if (!profile) throw new Error('Profil tidak ditemukan.');

  const totals = calculateSessionCalories(sessionData, profile);

  const record = {
    syncKey: sessionData.syncKey || existing?.syncKey || makeUid('sk'),
    profileUid: profile.uid,
    date: sessionData.date,
    attendance: sessionData.attendance || 'hadir',
    notes: String(sessionData.notes || '').trim(),
    readOnly: Boolean(sessionData.readOnly),
    source: sessionData.source || existing?.source || 'local',
    weights: Array.isArray(sessionData.weights) ? sessionData.weights : [],
    cardios: totals.cardiosWithCalories,
    weightCalories: totals.weightCalories,
    cardioCalories: totals.cardioCalories,
    totalCalories: totals.totalCalories,
    updatedAt: new Date().toISOString()
  };

  // Otomatis daftarkan nama gerakan baru ke katalog exercises
  const existingExList = await db.exercises.toArray();
  const knownNames = new Set(existingExList.map((e) => e.name.toLowerCase()));
  for (const w of record.weights) {
    const exName = String(w.exerciseName || '').trim();
    if (exName && !knownNames.has(exName.toLowerCase())) {
      knownNames.add(exName.toLowerCase());
      await db.exercises.add({ uid: makeUid('ex'), name: exName, category: 'Custom' });
    }
  }

  if (existing) {
    await db.sessions.update(existing.id, record);
    return { ...record, id: existing.id };
  } else {
    const id = await db.sessions.add(record);
    return { ...record, id };
  }
}

export async function deleteWorkoutSession(sessionId) {
  const target = await db.sessions.get(sessionId);
  if (!target) return false;
  if (target.readOnly) {
    throw new Error('Sesi Read-Only kiriman Coach/PT tidak dapat dihapus oleh Client.');
  }
  await db.sessions.delete(sessionId);
  return true;
}

// ================= BACKUP EXPORT & IMPORT (JSON & CSV) =================
export async function exportDatabaseJSON() {
  const [meta, profiles, exercises, cardioTypes, sessions] = await Promise.all([
    getAppMeta(),
    db.profiles.toArray(),
    db.exercises.toArray(),
    db.cardioTypes.toArray(),
    db.sessions.toArray()
  ]);

  return JSON.stringify(
    {
      app: 'FitSyncOfflineDexie',
      version: 2,
      exportedAt: new Date().toISOString(),
      data: {
        meta,
        profiles,
        exercises,
        cardioTypes,
        sessions
      }
    },
    null,
    2
  );
}

export async function importDatabaseJSON(rawJsonText) {
  let parsed;
  try {
    parsed = JSON.parse(rawJsonText);
  } catch {
    throw new Error('Format file JSON tidak valid.');
  }

  const payload = parsed?.data?.profiles ? parsed.data : parsed;
  if (!payload || !Array.isArray(payload.profiles) || !Array.isArray(payload.sessions)) {
    throw new Error('Struktur cadangan JSON tidak dikenali.');
  }

  await db.transaction(
    'rw',
    [db.settings, db.profiles, db.exercises, db.cardioTypes, db.sessions],
    async () => {
      await Promise.all([
        db.profiles.clear(),
        db.exercises.clear(),
        db.cardioTypes.clear(),
        db.sessions.clear()
      ]);

      // Normalisasi kompatibilitas v1 (id) & v2 (uid)
      const normalizedProfiles = payload.profiles.map((p) => ({
        uid: p.uid || p.id || makeUid('prof'),
        name: p.name || 'Pengguna',
        heightCm: Number(p.heightCm) || 170,
        weightKg: Number(p.weightKg) || 65,
        age: Number(p.age) || 25,
        createdAt: p.createdAt || new Date().toISOString(),
        updatedAt: p.updatedAt || new Date().toISOString()
      }));

      const normalizedExercises = (payload.exercises || INITIAL_EXERCISES).map((e) => ({
        uid: e.uid || e.id || makeUid('ex'),
        name: e.name,
        category: e.category || 'Custom'
      }));

      const normalizedCardios = (payload.cardioTypes || INITIAL_CARDIO_TYPES).map((c) => ({
        uid: c.uid || c.id || makeUid('cd'),
        name: c.name,
        isTreadmill: Boolean(c.isTreadmill),
        met: Number(c.met) || 6.5
      }));

      const normalizedSessions = payload.sessions.map((s) => {
        const { id: _omitId, ...rest } = s;
        return {
          ...rest,
          syncKey: s.syncKey || makeUid('sk'),
          profileUid: s.profileUid || s.profileId || normalizedProfiles[0]?.uid
        };
      });

      await db.profiles.bulkAdd(normalizedProfiles);
      await db.exercises.bulkAdd(normalizedExercises);
      await db.cardioTypes.bulkAdd(normalizedCardios);
      await db.sessions.bulkAdd(normalizedSessions);

      const activeUid =
        payload.meta?.activeProfileUid ||
        payload.meta?.activeProfileId ||
        normalizedProfiles[0]?.uid ||
        null;

      await db.settings.put({
        key: 'app_meta',
        role: payload.meta?.role || (normalizedProfiles.length > 1 ? 'coach' : 'client'),
        activeProfileUid: activeUid,
        createdAt: payload.meta?.createdAt || new Date().toISOString()
      });
    }
  );

  return true;
}

function csvEscape(val) {
  const s = String(val ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function parseCSVRows(text) {
  const rows = [];
  let cur = '';
  let row = [];
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cur);
      cur = '';
    } else if (ch === '\n') {
      row.push(cur);
      rows.push(row);
      row = [];
      cur = '';
    } else if (ch !== '\r') {
      cur += ch;
    }
  }
  if (cur.length > 0 || row.length > 0) {
    row.push(cur);
    rows.push(row);
  }
  return rows;
}

export async function exportDatabaseCSV(profileUidFilter = null) {
  const headers = [
    'SyncKey',
    'ProfileName',
    'HeightCm',
    'WeightKg',
    'Age',
    'Date',
    'Attendance',
    'ReadOnly',
    'Source',
    'TotalCalories',
    'Notes',
    'WeightsCompact',
    'CardiosCompact'
  ];

  const profiles = await db.profiles.toArray();
  const profMap = new Map(profiles.map((p) => [p.uid, p]));
  const allSessions = profileUidFilter
    ? await db.sessions.where('profileUid').equals(profileUidFilter).toArray()
    : await db.sessions.toArray();

  const lines = [headers.join(',')];
  allSessions.forEach((s) => {
    const prof = profMap.get(s.profileUid) || {
      name: 'Pengguna',
      heightCm: 170,
      weightKg: 65,
      age: 25
    };
    const weightsStr = (s.weights || [])
      .map((w) => {
        const setsStr = (w.sets || []).map((st) => `${st.reps}x${st.weightKg}kg`).join('/');
        return `${w.exerciseName}:${setsStr}`;
      })
      .join('; ');
    const cardiosStr = (s.cardios || [])
      .map((c) => {
        const extra = c.isTreadmill
          ? `@${c.speedKmh || 0}kmh+${c.inclinePct || 0}%`
          : `@MET${c.met || 6}`;
        return `${c.typeName}:${c.durationMin}m${extra}=${c.calories}kcal`;
      })
      .join('; ');

    const row = [
      s.syncKey || '',
      prof.name,
      prof.heightCm,
      prof.weightKg,
      prof.age,
      s.date,
      s.attendance,
      s.readOnly ? '1' : '0',
      s.source || 'local',
      s.totalCalories || 0,
      s.notes || '',
      weightsStr,
      cardiosStr
    ].map(csvEscape);

    lines.push(row.join(','));
  });

  return lines.join('\n');
}

export async function importDatabaseCSV(csvText) {
  const rows = parseCSVRows(csvText.trim());
  if (rows.length < 2) throw new Error('File CSV kosong atau tidak memiliki baris data.');

  const header = rows[0].map((h) => h.trim());
  const idx = {};
  header.forEach((h, i) => {
    idx[h] = i;
  });

  if (idx.Date === undefined || idx.ProfileName === undefined) {
    throw new Error('Header CSV tidak sesuai format cadangan FitSync.');
  }

  let importedCount = 0;
  const meta = await getAppMeta();

  for (let r = 1; r < rows.length; r++) {
    const cols = rows[r];
    if (!cols || cols.length < 4 || !cols[idx.Date]) continue;

    const profName = (cols[idx.ProfileName] || 'Pengguna').trim();
    let prof = await db.profiles
      .filter((p) => p.name.toLowerCase() === profName.toLowerCase())
      .first();

    if (!prof) {
      prof = await upsertProfile({
        name: profName,
        heightCm: Number(cols[idx.HeightCm]) || 170,
        weightKg: Number(cols[idx.WeightKg]) || 65,
        age: Number(cols[idx.Age]) || 25
      });
    }

    const weights = [];
    const weightsRaw = (cols[idx.WeightsCompact] || '').trim();
    if (weightsRaw) {
      weightsRaw.split(';').forEach((chunk) => {
        const part = chunk.trim();
        if (!part) return;
        const colonIdx = part.lastIndexOf(':');
        if (colonIdx < 0) return;
        const exName = part.slice(0, colonIdx).trim();
        const sets = part
          .slice(colonIdx + 1)
          .trim()
          .split('/')
          .map((sp) => {
            const m = sp.match(/([\d.]+)x([\d.]+)/i);
            return m ? { reps: Number(m[1]), weightKg: Number(m[2]) } : null;
          })
          .filter(Boolean);
        if (exName && sets.length) {
          weights.push({ id: makeUid('w'), exerciseName: exName, sets });
        }
      });
    }

    const cardios = [];
    const cardiosRaw = (cols[idx.CardiosCompact] || '').trim();
    if (cardiosRaw) {
      cardiosRaw.split(';').forEach((chunk) => {
        const part = chunk.trim();
        if (!part) return;
        const colonIdx = part.indexOf(':');
        if (colonIdx < 0) return;
        const typeName = part.slice(0, colonIdx).trim();
        const rest = part.slice(colonIdx + 1).trim();
        const durMatch = rest.match(/^([\d.]+)m/);
        const durationMin = durMatch ? Number(durMatch[1]) : 20;
        const tmMatch = rest.match(/@([\d.]+)kmh\+([\d.]+)%/);
        const metMatch = rest.match(/@MET([\d.]+)/);
        const isTreadmill = Boolean(tmMatch) || typeName.toLowerCase() === 'treadmill';
        cardios.push({
          id: makeUid('c'),
          typeName,
          isTreadmill,
          durationMin,
          speedKmh: tmMatch ? Number(tmMatch[1]) : isTreadmill ? 6 : null,
          inclinePct: tmMatch ? Number(tmMatch[2]) : isTreadmill ? 0 : null,
          met: metMatch ? Number(metMatch[1]) : 6.0
        });
      });
    }

    const syncKey = cols[idx.SyncKey] || makeUid('sk');
    const isRO = cols[idx.ReadOnly] === '1' && meta.role === 'client';

    await saveWorkoutSession(
      {
        syncKey,
        profileUid: prof.uid,
        date: cols[idx.Date],
        attendance: cols[idx.Attendance] || 'hadir',
        notes: cols[idx.Notes] || '',
        readOnly: isRO,
        source: cols[idx.Source] || 'import',
        weights,
        cardios
      },
      { allowOverwriteReadOnly: true }
    );
    importedCount++;
  }

  const refreshedMeta = await getAppMeta();
  const allProfs = await db.profiles.toArray();
  if (!refreshedMeta.role && allProfs.length > 0) {
    await db.settings.put({
      ...refreshedMeta,
      role: allProfs.length > 1 ? 'coach' : 'client',
      activeProfileUid: refreshedMeta.activeProfileUid || allProfs[0].uid
    });
  }

  return importedCount;
}

export async function resetEntireDatabase() {
  await db.transaction(
    'rw',
    [db.settings, db.profiles, db.exercises, db.cardioTypes, db.sessions],
    async () => {
      await Promise.all([
        db.settings.clear(),
        db.profiles.clear(),
        db.exercises.clear(),
        db.cardioTypes.clear(),
        db.sessions.clear()
      ]);
      await db.settings.put({
        key: 'app_meta',
        role: null,
        activeProfileUid: null,
        createdAt: new Date().toISOString()
      });
      await db.exercises.bulkAdd(INITIAL_EXERCISES);
      await db.cardioTypes.bulkAdd(INITIAL_CARDIO_TYPES);
    }
  );
}
