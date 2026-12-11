export interface CaoSurchargeRates {
  eveningPct: number;
  nightPct: number;
  weekendPct: number;
  holidayPct: number;
  overtimePct: number;
}

export function getCaoSurchargeRates(): CaoSurchargeRates {
  const num = (key: string, def: number) => {
    const v = Number(localStorage.getItem(key));
    return Number.isFinite(v) && v >= 0 ? v : def;
  };
  return {
    eveningPct: num('caoEveningPct', 15),
    nightPct: num('caoNightPct', 30),
    weekendPct: num('caoWeekendPct', 50),
    holidayPct: num('caoHolidayPct', 100),
    overtimePct: num('caoOvertimePct', 30),
  };
}

export function computeShiftSurcharge(shift: any): { label: string; pct: number } {
  const rates = getCaoSurchargeRates();
  const dateVal = shift?.date || shift?.startTime || shift?.createdAt;
  const d = dateVal ? new Date(dateVal) : null;

  if (shift?.isHoliday) {
    return { label: 'Holiday', pct: rates.holidayPct };
  }
  if (d && !Number.isNaN(d.getTime())) {
    const day = d.getDay();
    if (day === 0 || day === 6) {
      return { label: 'Weekend', pct: rates.weekendPct };
    }
    const hour = d.getHours();
    if (hour >= 22 || hour < 6) {
      return { label: 'Night', pct: rates.nightPct };
    }
    if (hour >= 18) {
      return { label: 'Evening', pct: rates.eveningPct };
    }
  }
  if (Number(shift?.overtimeHours || 0) > 0) {
    return { label: 'Overtime', pct: rates.overtimePct };
  }
  return { label: 'Standard', pct: 0 };
}
