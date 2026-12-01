/**
 * FitSync Physiological Calorie Estimation Engine
 * Menghitung estimasi kalori berdasarkan Berat Badan (kg), Tinggi Badan (cm), dan Umur (tahun):
 * 1. Treadmill: Persamaan metabolik ACSM (VO2 jalan kaki <= 6.5 km/j vs lari > 6.5 km/j + elevasi incline %)
 *    dikoreksi faktor RMR Mifflin-St Jeor berdasarkan umur & tinggi badan.
 * 2. Sepeda Statis: Level Pemberat 1-15 (memetakan resistensi ke MET 3.5 - 11.2).
 * 3. Kardio Umum / Custom: Nilai MET dikalibrasi dengan berat badan & faktor metabolisme umur.
 * 4. Latihan Beban: Membedakan mode Bilateral (2 tangan/kaki) vs Unilateral (1 tangan/kaki, 2 sisi),
 *    intensitas RIR (0, 0.5, 1..7), volume mekanik (reps x kg), BB, dan umur.
 */

export function isStaticBikeCardio(cardio) {
  if (!cardio) return false;
  if (cardio.isStaticBike) return true;
  const name = String(cardio.typeName || cardio.name || '').toLowerCase();
  return name.includes('sepeda') || name.includes('bike') || name.includes('cycling');
}

export function getMetabolicFactor(profile) {
  const weight = Math.max(20, Number(profile?.weightKg) || 65);
  const height = Math.max(80, Number(profile?.heightCm) || 170);
  const age = Math.max(8, Number(profile?.age) || 25);

  // Rata-rata netral RMR harian Mifflin-St Jeor: 10*W + 6.25*H - 5*A - 78
  const rmrDaily = Math.max(900, 10 * weight + 6.25 * height - 5 * age - 78);
  const standardDaily = 24 * weight;
  const factor = Math.max(0.8, Math.min(1.22, rmrDaily / standardDaily));

  return { weight, height, age, factor };
}

export function calcTreadmillCalories({ durationMin, speedKmh, inclinePct }, profile) {
  const dur = Math.max(0, Number(durationMin) || 0);
  if (dur <= 0) return 0;

  const { weight, factor } = getMetabolicFactor(profile);
  const speed = Math.max(0.5, Number(speedKmh) || 5.0);
  const incline = Math.max(0, Number(inclinePct) || 0);

  const speedMMin = (speed * 1000) / 60;
  const grade = incline / 100;

  // ACSM Metabolic Equations (mL O2 / kg / min)
  const vo2 =
    speed <= 6.5
      ? 3.5 + 0.1 * speedMMin + 1.8 * speedMMin * grade
      : 3.5 + 0.2 * speedMMin + 0.9 * speedMMin * grade;

  const kcalPerMin = ((vo2 * weight) / 1000) * 5 * factor;
  return Math.round(kcalPerMin * dur);
}

export function calcStaticBikeCalories({ durationMin, resistanceLevel }, profile) {
  const dur = Math.max(0, Number(durationMin) || 0);
  if (dur <= 0) return 0;

  const { weight, factor } = getMetabolicFactor(profile);
  const level = Math.max(1, Math.min(15, Number(resistanceLevel) || 5));
  // Level 1 (3.5 MET) -> Level 8 (7.35 MET) -> Level 15 (11.2 MET)
  const metVal = 3.5 + (level - 1) * 0.55;
  const kcalPerMin = ((metVal * 3.5 * weight) / 200) * factor;
  return Math.round(kcalPerMin * dur);
}

export function calcGeneralCardioCalories({ durationMin, met }, profile) {
  const dur = Math.max(0, Number(durationMin) || 0);
  if (dur <= 0) return 0;

  const { weight, factor } = getMetabolicFactor(profile);
  const metVal = Math.max(1.5, Number(met) || 6.0);
  const kcalPerMin = ((metVal * 3.5 * weight) / 200) * factor;
  return Math.round(kcalPerMin * dur);
}

function getRirIntensityMultiplier(rir) {
  if (rir === '' || rir === null || rir === undefined) return 1.0;
  const val = Number(rir);
  if (Number.isNaN(val)) return 1.0;
  if (val <= 1) return 1.15; // Sangat intens (mendekati failure)
  if (val <= 3) return 1.05; // Intensitas tinggi (hypertrophy zone)
  if (val <= 5) return 0.95; // Moderat
  return 0.85; // Ringan / pemanasan (RIR 6-7)
}

export function calcSingleExerciseCalories(weightItem, profile) {
  if (!weightItem || !Array.isArray(weightItem.sets) || weightItem.sets.length === 0) return 0;
  const { weight, factor } = getMetabolicFactor(profile);

  const isUnilateral = weightItem.limbMode === 'unilateral';
  // Unilateral dikerjakan 2 sisi (kiri & kanan), durasi kerja & total usaha efektif ~1.65x
  const sideDurationMult = isUnilateral ? 1.65 : 1.0;
  const sideVolumeMult = isUnilateral ? 2.0 : 1.0;

  let totalKcal = 0;

  weightItem.sets.forEach((s) => {
    const reps = Math.max(0, Number(s.reps) || 0);
    if (reps <= 0) return;

    const load = Math.max(0, Number(s.weightKg) || 0);
    const effectiveLoad = load > 0 ? load : weight * (isUnilateral ? 0.25 : 0.35);
    const setVolume = reps * effectiveLoad * sideVolumeMult;

    const rirMult = getRirIntensityMultiplier(s.rir);
    const estMinutes = 2.2 * sideDurationMult;
    const baseKcal = ((4.5 * 3.5 * weight) / 200) * estMinutes * factor * rirMult;
    const mechanicalBonus = setVolume * 0.008 * rirMult;

    totalKcal += baseKcal + mechanicalBonus;
  });

  return Math.round(totalKcal);
}

export function calcWeightTrainingCalories(weightsList, profile) {
  if (!Array.isArray(weightsList) || weightsList.length === 0) return 0;
  return weightsList.reduce((sum, item) => sum + calcSingleExerciseCalories(item, profile), 0);
}

export function calculateSessionCalories(sessionData, profile) {
  if (sessionData.attendance && sessionData.attendance !== 'hadir') {
    return {
      cardiosWithCalories: [],
      weightCalories: 0,
      cardioCalories: 0,
      totalCalories: 0
    };
  }

  let cardioCalories = 0;
  const cardiosWithCalories = (sessionData.cardios || []).map((c) => {
    let kcal = 0;
    if (isStaticBikeCardio(c)) {
      kcal = calcStaticBikeCalories(c, profile);
    } else if (c.isTreadmill) {
      kcal = calcTreadmillCalories(c, profile);
    } else {
      kcal = calcGeneralCardioCalories(c, profile);
    }
    cardioCalories += kcal;
    return { ...c, calories: kcal };
  });

  const weightCalories = calcWeightTrainingCalories(sessionData.weights || [], profile);

  return {
    cardiosWithCalories,
    weightCalories,
    cardioCalories,
    totalCalories: weightCalories + cardioCalories
  };
}
