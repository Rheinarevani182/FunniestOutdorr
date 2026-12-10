export const money = (v) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(v || 0);

export const fmt = (d) =>
  new Date(d).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(String(d).includes("T") ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZoneName: "short" } : {}),
    timeZone: "Asia/Jakarta",
  });

export const day = (n = 0) =>
  new Date(Date.now() + n * 86400000 + 7 * 3600000).toISOString().slice(0, 10);

export const defaultDates = { start: day(1), end: day(3), time: "10:00" };

export const datePayload = (d) => ({
  start_at: d.start + "T" + (d.time || "10:00") + ":00+07:00",
  end_at: d.end + "T" + (d.endTime || d.time || "10:00") + ":00+07:00",
});
export function wibDateParts(value) {const t = new Date(Date.parse(value)+7*3600000).toISOString();return {date:t.slice(0,10),time:t.slice(11,16)};}
