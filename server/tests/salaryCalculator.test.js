const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateMonthlySalary, getDaysInMonth } = require('../utils/salaryCalculator');

test('30-day month with 1 marked CL + Sundays + Holiday gives 30 payable days (no double CL)', () => {
  assert.equal(getDaysInMonth(2026, 11), 30);
  const records = {};
  for (let d = 1; d <= 30; d++) {
    records[d] = 'P';
  }
  records[1] = 'S';
  records[8] = 'S';
  records[15] = 'S';
  records[22] = 'S';
  records[29] = 'S';
  records[10] = 'H';
  records[20] = 'CL';

  const result = calculateMonthlySalary({
    monthlySalary: 30000,
    year: 2026,
    month: 11,
    records,
  });

  assert.equal(result.daysInMonth, 30);
  assert.equal(result.perDaySalary, 1000);
  assert.equal(result.breakdown.clDays, 1);
  assert.equal(result.breakdown.bonusClDays, 0);
  assert.equal(result.breakdown.totalPayableDays, 30);
  assert.equal(result.calculatedSalary, 30000);
});

test('31-day month full attendance with 0 marked CL automatically adds +1 Monthly CL (32 payable days)', () => {
  const records = {};
  for (let d = 1; d <= 31; d++) records[d] = 'P';

  const result = calculateMonthlySalary({
    monthlySalary: 31000,
    year: 2026,
    month: 12,
    records,
  });

  assert.equal(result.daysInMonth, 31);
  assert.equal(result.perDaySalary, 1000);
  assert.equal(result.breakdown.clDays, 1);
  assert.equal(result.breakdown.bonusClDays, 1);
  assert.equal(result.breakdown.totalPayableDays, 32);
  assert.equal(result.calculatedSalary, 32000);
});

test('Sandwich rule: Saturday Absent + Sunday + Monday Absent => Sunday counted as Absent (+1 auto CL)', () => {
  const records = {};
  for (let d = 1; d <= 30; d++) records[d] = 'P';
  records[7] = 'A';
  records[8] = 'S';
  records[9] = 'A';

  const result = calculateMonthlySalary({
    monthlySalary: 30000,
    year: 2026,
    month: 11,
    records,
  });

  // 27 P + 0 paid Sun + 1 auto CL = 28 payable days (and with clOverride: 0 it's 27)
  assert.equal(result.breakdown.absentDays, 2);
  assert.equal(result.breakdown.sandwichedSundays, 1);
  assert.equal(result.breakdown.paidSundays, 0);
  assert.equal(result.breakdown.effectiveAbsentDays, 3);
  assert.equal(result.breakdown.totalPayableDays, 28);
  assert.equal(result.calculatedSalary, 28000);

  const withoutCL = calculateMonthlySalary({
    monthlySalary: 30000,
    year: 2026,
    month: 11,
    records,
    clOverride: 0,
  });
  assert.equal(withoutCL.breakdown.totalPayableDays, 27);
  assert.equal(withoutCL.calculatedSalary, 27000);
});

test('Sunday is NOT sandwiched if only Saturday is Absent and Monday is Present', () => {
  const records = {};
  for (let d = 1; d <= 30; d++) records[d] = 'P';
  records[7] = 'A';
  records[8] = 'S';
  records[9] = 'P';

  const result = calculateMonthlySalary({
    monthlySalary: 30000,
    year: 2026,
    month: 11,
    records,
    clOverride: 0,
  });

  assert.equal(result.breakdown.sandwichedSundays, 0);
  assert.equal(result.breakdown.paidSundays, 1);
  assert.equal(result.breakdown.totalPayableDays, 29);
  assert.equal(result.calculatedSalary, 29000);
});

test('Sandwich rule for Holiday: prev day Absent + Holiday + next day Absent => Holiday counted as Absent', () => {
  const records = {};
  for (let d = 1; d <= 30; d++) records[d] = 'P';
  records[14] = 'A';
  records[15] = 'H';
  records[16] = 'A';

  const result = calculateMonthlySalary({
    monthlySalary: 30000,
    year: 2026,
    month: 11,
    records,
    clOverride: 0,
  });

  assert.equal(result.breakdown.sandwichedHolidays, 1);
  assert.equal(result.breakdown.paidHolidays, 0);
  assert.equal(result.breakdown.effectiveAbsentDays, 3);
  assert.equal(result.breakdown.totalPayableDays, 27);
  assert.equal(result.calculatedSalary, 27000);
});

test('2 Half Days equal 1 Present Day (and 3 Half Days = 1.5 days)', () => {
  const records = {};
  for (let d = 1; d <= 30; d++) records[d] = 'P';
  records[2] = 'HD';
  records[3] = 'HD';

  const res2HD = calculateMonthlySalary({
    monthlySalary: 30000,
    year: 2026,
    month: 11,
    records,
    clOverride: 0,
  });

  assert.equal(res2HD.breakdown.presentDays, 28);
  assert.equal(res2HD.breakdown.halfDays, 2);
  assert.equal(res2HD.breakdown.halfDayPresentEquivalent, 1);
  assert.equal(res2HD.breakdown.totalPayableDays, 29);
  assert.equal(res2HD.calculatedSalary, 29000);

  records[4] = 'HD';
  const res3HD = calculateMonthlySalary({
    monthlySalary: 30000,
    year: 2026,
    month: 11,
    records,
    clOverride: 0,
  });
  assert.equal(res3HD.breakdown.totalPayableDays, 28.5);
  assert.equal(res3HD.calculatedSalary, 28500);
});

test('Work From Home (WFH) counts as 1 full payable day and avoids Sandwich Rule', () => {
  const records = {};
  for (let d = 1; d <= 30; d++) records[d] = 'P';
  records[7] = 'WFH';
  records[8] = 'S';
  records[9] = 'A';

  const result = calculateMonthlySalary({
    monthlySalary: 30000,
    year: 2026,
    month: 11,
    records,
    clOverride: 0,
  });

  assert.equal(result.breakdown.wfhDays, 1);
  assert.equal(result.breakdown.paidSundays, 1);
  assert.equal(result.breakdown.sandwichedSundays, 0);
  assert.equal(result.breakdown.totalPayableDays, 29);
  assert.equal(result.calculatedSalary, 29000);
});
