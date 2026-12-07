export const MONTHS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

export const ATTENDANCE_STATUSES = [
  { code: 'P', label: 'Present', short: 'P', pay: '1 Day' },
  { code: 'WFH', label: 'Work From Home', short: 'WFH', pay: '1 Day' },
  { code: 'A', label: 'Absent', short: 'A', pay: '0 Day' },
  { code: 'HD', label: 'Half Day', short: 'HD', pay: '0.5 Day (2 HD = 1 P)' },
  { code: 'CL', label: 'Casual Leave', short: 'CL', pay: '1 Day' },
  { code: 'S', label: 'Sunday', short: 'S', pay: '1 Day (Sandwich Rule)' },
  { code: 'H', label: 'Holiday', short: 'H', pay: '1 Day (Sandwich Rule)' },
];

export const STATUS_CYCLE = ['P', 'WFH', 'A', 'HD', 'CL', 'S', 'H', ''];

export function formatINR(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDate(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getMonthName(month) {
  return MONTHS.find((m) => m.value === Number(month))?.label || '';
}

export function numberToIndianWords(amount) {
  const num = Math.round(Math.abs(Number(amount || 0)));
  if (num === 0) return 'Zero Rupees Only';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (n) => {
    if (n < 20) return ones[n];
    return `${tens[Math.floor(n / 10)]}${n % 10 ? ' ' + ones[n % 10] : ''}`;
  };

  const threeDigits = (n) => {
    const h = Math.floor(n / 100);
    const rem = n % 100;
    return `${h ? ones[h] + ' Hundred' : ''}${h && rem ? ' ' : ''}${rem ? twoDigits(rem) : ''}`;
  };

  const crore = Math.floor(num / 10000000);
  const lakh = Math.floor((num % 10000000) / 100000);
  const thousand = Math.floor((num % 100000) / 1000);
  const rest = num % 1000;

  const parts = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));

  return `Rupees ${parts.join(' ')} Only`;
}

/**
 * Client-side preview of sandwiched Sunday ('S') and Holiday ('H') days
 * so the attendance grid can highlight them immediately.
 */
export function detectSandwichedDays(records = {}, daysInMonth = 31) {
  const sandwiched = new Set();
  const get = (day) => records[String(day)] || records[day] || '';
  let d = 1;
  while (d <= daysInMonth) {
    const st = get(d);
    if (st === 'S' || st === 'H') {
      const start = d;
      while (d <= daysInMonth && (get(d) === 'S' || get(d) === 'H')) {
        d++;
      }
      const end = d - 1;
      if (get(start - 1) === 'A' && get(end + 1) === 'A') {
        for (let k = start; k <= end; k++) sandwiched.add(k);
      }
    } else {
      d++;
    }
  }
  return sandwiched;
}
