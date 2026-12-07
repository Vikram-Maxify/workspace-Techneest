/**
 * Salary & Attendance Calculation Engine
 *
 * Rules:
 * 1. Month days = exact number of days in (year, month): 28, 29, 30, or 31.
 * 2. Per-day salary = monthlySalary / daysInMonth.
 * 3. Sandwich Rule:
 *    - If an employee is Absent ('A') on BOTH the day immediately before and the day
 *      immediately after a Sunday ('S') or Holiday ('H') (or a contiguous block of 'S'/'H'),
 *      then that Sunday / Holiday is also counted as Absent (unpaid).
 *    - Example: Saturday = 'A', Sunday = 'S', Monday = 'A' => Sunday becomes Absent (0 pay).
 *    - Same rule applies to Holiday ('H'): prev day = 'A', Holiday = 'H', next day = 'A' => Holiday becomes Absent.
 * 4. Payable Days:
 *    - Present ('P')      = 1.0 day
 *    - Half Day ('HD')    = 0.5 day (2 Half Days = 1 Present Day)
 *    - Casual Leave ('CL')= 1.0 day
 *    - Paid Sunday ('S')  = 1.0 day (when not sandwiched)
 *    - Paid Holiday ('H') = 1.0 day (when not sandwiched)
 *    - Absent ('A')       = 0.0 day
 * 5. Calculated Salary = perDaySalary * totalPayableDays.
 */

function getDaysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

function getSundaysInMonth(year, month) {
  const days = getDaysInMonth(year, month);
  const sundays = [];
  for (let d = 1; d <= days; d++) {
    if (new Date(year, month - 1, d).getDay() === 0) {
      sundays.push(d);
    }
  }
  return sundays;
}

function normalizeRecords(records) {
  const map = {};
  if (!records) return map;
  if (records instanceof Map) {
    for (const [k, v] of records.entries()) {
      map[Number(k)] = v || '';
    }
  } else {
    for (const [k, v] of Object.entries(records)) {
      map[Number(k)] = v || '';
    }
  }
  return map;
}

function round2(val) {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

function calculateMonthlySalary({
  monthlySalary,
  year,
  month,
  records = {},
  prevMonthLastStatus = '',
  nextMonthFirstStatus = '',
  clOverride = null,
}) {
  const daysInMonth = getDaysInMonth(year, month);
  const perDaySalary = daysInMonth > 0 ? monthlySalary / daysInMonth : 0;
  const dayMap = normalizeRecords(records);

  const getStatus = (day) => {
    if (day < 1) return prevMonthLastStatus || '';
    if (day > daysInMonth) return nextMonthFirstStatus || '';
    return dayMap[day] || '';
  };

  // Detect sandwiched Sundays ('S') and Holidays ('H')
  const sandwichedDaySet = new Set();
  let d = 1;
  while (d <= daysInMonth) {
    const status = getStatus(d);
    if (status === 'S' || status === 'H') {
      const start = d;
      while (d <= daysInMonth && (getStatus(d) === 'S' || getStatus(d) === 'H')) {
        d++;
      }
      const end = d - 1;
      const beforeStatus = getStatus(start - 1);
      const afterStatus = getStatus(end + 1);

      if (beforeStatus === 'A' && afterStatus === 'A') {
        for (let k = start; k <= end; k++) {
          sandwichedDaySet.add(k);
        }
      }
    } else {
      d++;
    }
  }

  let presentDays = 0;
  let wfhDays = 0;
  let absentDays = 0;
  let halfDays = 0;
  let markedClDays = 0;
  let paidSundays = 0;
  let sandwichedSundays = 0;
  let paidHolidays = 0;
  let sandwichedHolidays = 0;
  let unmarkedDays = 0;

  const sandwichedDays = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const status = getStatus(day);
    switch (status) {
      case 'P':
        presentDays += 1;
        break;
      case 'WFH':
        wfhDays += 1;
        break;
      case 'A':
        absentDays += 1;
        break;
      case 'HD':
        halfDays += 1;
        break;
      case 'CL':
        markedClDays += 1;
        break;
      case 'S':
        if (sandwichedDaySet.has(day)) {
          sandwichedSundays += 1;
          sandwichedDays.push({ day, originalStatus: 'S' });
        } else {
          paidSundays += 1;
        }
        break;
      case 'H':
        if (sandwichedDaySet.has(day)) {
          sandwichedHolidays += 1;
          sandwichedDays.push({ day, originalStatus: 'H' });
        } else {
          paidHolidays += 1;
        }
        break;
      default:
        unmarkedDays += 1;
        break;
    }
  }

  const hasAnyMarkedAttendance = unmarkedDays < daysInMonth;
  // Every employee gets 1 monthly CL automatically (when attendance is marked),
  // unless overridden (e.g., 0 or 2) in the salary sheet.
  const clAllowance =
    clOverride !== null && clOverride !== undefined
      ? Math.max(0, Number(clOverride))
      : hasAnyMarkedAttendance
      ? 1
      : 0;
  const bonusClDays = Math.max(0, clAllowance - markedClDays);
  const clDays = markedClDays + bonusClDays;

  const halfDayPresentEquivalent = halfDays * 0.5;
  const effectiveAbsentDays = absentDays + sandwichedSundays + sandwichedHolidays;
  const totalPayableDays =
    presentDays + wfhDays + halfDayPresentEquivalent + clDays + paidSundays + paidHolidays;

  const calculatedSalary = round2(perDaySalary * totalPayableDays);
  const deductionAmount = round2(Math.max(0, monthlySalary - calculatedSalary));

  return {
    year,
    month,
    daysInMonth,
    monthlySalary: round2(monthlySalary),
    perDaySalary: round2(perDaySalary),
    breakdown: {
      presentDays,
      wfhDays,
      halfDays,
      halfDayPresentEquivalent,
      markedClDays,
      bonusClDays,
      clDays,
      paidSundays,
      sandwichedSundays,
      paidHolidays,
      sandwichedHolidays,
      absentDays,
      effectiveAbsentDays,
      unmarkedDays,
      totalPayableDays,
    },
    sandwichedDays,
    calculatedSalary,
    deductionAmount,
  };
}

module.exports = {
  getDaysInMonth,
  getSundaysInMonth,
  calculateMonthlySalary,
  round2,
};
