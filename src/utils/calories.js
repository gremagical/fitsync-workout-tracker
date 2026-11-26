/**
 * FitSync Physiological Calorie Estimation Engine
 * Menghitung estimasi kalori berdasarkan Berat Badan (kg), Tinggi Badan (cm), dan Umur (tahun):
 * 1. Treadmill: Persamaan metabolik ACSM (VO2 jalan kaki <= 6.5 km/j vs lari > 6.5 km/j + elevasi incline %)
 *    dikoreksi faktor RMR Mifflin-St Jeor berdasarkan umur & tinggi badan.
 * 2. Kardio Umum / Custom: Nilai MET dikalibrasi dengan berat badan & faktor metabolisme umur.
 * 3. Latihan Beban: Estimasi energi berdasarkan jumlah set aktif, volume mekanik (reps x kg), BB, dan umur.
 */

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

export function calcGeneralCardioCalories({ durationMin, met }, profile) {
  const dur = Math.max(0, Number(durationMin) || 0);
  if (dur <= 0) return 0;

  const { weight, factor } = getMetabolicFactor(profile);
  const metVal = Math.max(1.5, Number(met) || 6.0);
  const kcalPerMin = ((metVal * 3.5 * weight) / 200) * factor;
  return Math.round(kcalPerMin * dur);
}

export function calcWeightTrainingCalories(weightsList, profile) {
  if (!Array.isArray(weightsList) || weightsList.length === 0) return 0;
  const { weight, factor } = getMetabolicFactor(profile);

  let totalSets = 0;
  let totalVolumeKg = 0;

  weightsList.forEach((item) => {
    (item.sets || []).forEach((s) => {
      const reps = Math.max(0, Number(s.reps) || 0);
      const load = Math.max(0, Number(s.weightKg) || 0);
      if (reps > 0) {
        totalSets += 1;
        totalVolumeKg += reps * (load > 0 ? load : weight * 0.35);
      }
    });
  });

  if (totalSets === 0) return 0;

  const estMinutes = totalSets * 2.2;
  const baseKcal = ((4.5 * 3.5 * weight) / 200) * estMinutes * factor;
  const mechanicalBonus = totalVolumeKg * 0.008;

  return Math.round(baseKcal + mechanicalBonus);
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
    const kcal = c.isTreadmill
      ? calcTreadmillCalories(c, profile)
      : calcGeneralCardioCalories(c, profile);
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
