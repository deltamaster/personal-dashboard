const test = require("node:test");
const assert = require("node:assert/strict");
const {
  solarToLunar,
  lunarToSolar,
  formatLunar,
  westernZodiac,
  solarTermsForYear,
  describeSolarTerm,
  holidaysOnDate,
  describeCalendar,
  shiftInstant,
} = require("./calendar-logic");

test("converts known Chinese New Year and festival dates", () => {
  assert.deepEqual(solarToLunar(2026, 2, 17), { year: 2026, month: 1, day: 1, leap: false });
  assert.deepEqual(lunarToSolar(2026, 1, 1, false), { year: 2026, month: 2, day: 17 });
  assert.deepEqual(lunarToSolar(2026, 5, 5, false), { year: 2026, month: 6, day: 19 });
  assert.deepEqual(lunarToSolar(2026, 8, 15, false), { year: 2026, month: 9, day: 25 });
  assert.deepEqual(solarToLunar(2025, 1, 29), { year: 2025, month: 1, day: 1, leap: false });
  assert.match(formatLunar(solarToLunar(2026, 2, 17), "zh"), /正月初一/);
});

test("maps western zodiac signs on cusp dates", () => {
  assert.equal(westernZodiac(12, 23).en, "Capricorn");
  assert.equal(westernZodiac(12, 23).emoji, "♑");
  assert.equal(westernZodiac(1, 19).en, "Capricorn");
  assert.equal(westernZodiac(1, 20).en, "Aquarius");
  assert.equal(westernZodiac(3, 21).en, "Aries");
});

test("computes 2026 solar terms on the Beijing calendar day", () => {
  const terms = Object.fromEntries(solarTermsForYear(2026).map((term) => [term.key, term.chinaDate]));
  assert.equal(terms.xiaohan, "2026-01-05");
  assert.equal(terms.lichun, "2026-02-04");
  assert.equal(terms.chunfen, "2026-03-20");
  assert.equal(terms.qingming, "2026-04-05");
  assert.equal(terms.xiazhi, "2026-06-21");
  assert.equal(terms.qiufen, "2026-09-23");
  assert.equal(terms.dongzhi, "2026-12-22");
});

test("reports the current or next solar term", () => {
  const onTerm = describeSolarTerm(new Date("2026-12-22T00:00:00+08:00"), "zh");
  assert.equal(onTerm.onTermDay, true);
  assert.match(onTerm.label, /冬至/);
  const after = describeSolarTerm(new Date("2026-12-23T12:00:00+08:00"), "en");
  assert.equal(after.onTermDay, false);
  assert.match(after.label, /Minor Cold/);
});

test("lists official holidays for the requested regions", () => {
  const chinaNational = holidaysOnDate(new Date("2026-10-01T04:00:00Z"), "zh");
  assert.equal(chinaNational.find((row) => row.id === "CN").label.includes("国庆节"), true);
  const usIndependence = holidaysOnDate(new Date("2026-07-03T16:00:00Z"), "en");
  assert.equal(usIndependence.find((row) => row.id === "US").label.includes("Independence Day"), true);
  const ukBoxing = holidaysOnDate(new Date("2026-12-28T12:00:00Z"), "en");
  assert.equal(ukBoxing.find((row) => row.id === "UK").label.includes("Boxing Day"), true);
  const japanCitizen = holidaysOnDate(new Date("2026-09-22T03:00:00Z"), "en");
  assert.equal(japanCitizen.find((row) => row.id === "JP").names.length > 0, true);
  const hongKongQingming = holidaysOnDate(new Date("2026-04-06T04:00:00Z"), "en");
  assert.equal(hongKongQingming.find((row) => row.id === "HK").label.includes("Ching Ming"), true);
  const hongKongEaster = holidaysOnDate(new Date("2026-04-07T04:00:00Z"), "en");
  assert.equal(hongKongEaster.find((row) => row.id === "HK").label.includes("Easter Monday"), true);
  const singapore = holidaysOnDate(new Date("2026-08-10T04:00:00Z"), "en");
  assert.equal(singapore.find((row) => row.id === "SG").label.includes("National Day"), true);
  const india = holidaysOnDate(new Date("2026-01-26T06:00:00Z"), "en");
  assert.equal(india.find((row) => row.id === "IN").label.includes("Republic Day"), true);
});

test("labels regional and ethnic holidays", () => {
  const zhuang = holidaysOnDate(new Date("2026-04-18T04:00:00Z"), "zh").find((row) => row.id === "CN");
  assert.equal(zhuang.kind, "holiday");
  assert.match(zhuang.label, /三月三（广西壮族）/);
  const patriots = holidaysOnDate(new Date("2026-04-20T16:00:00Z"), "en").find((row) => row.id === "US");
  assert.match(patriots.label, /Patriots' Day \(Massachusetts and Maine\)/);
  const onam = holidaysOnDate(new Date("2026-08-26T06:00:00Z"), "en").find((row) => row.id === "IN");
  assert.match(onam.label, /Thiruvonam \(Kerala\)/);
  const scotland = holidaysOnDate(new Date("2026-11-30T12:00:00Z"), "en").find((row) => row.id === "UK");
  assert.match(scotland.label, /St Andrew's Day \(Scotland\)/);
  const pending = holidaysOnDate(new Date("2027-04-09T04:00:00Z"), "zh").find((row) => row.id === "CN");
  assert.match(pending.label, /三月三（广西壮族，节日当天）/);
});

test("shows the next holiday when today is not a holiday", () => {
  const rows = holidaysOnDate(new Date("2026-12-23T04:00:00Z"), "zh");
  const china = rows.find((row) => row.id === "CN");
  assert.equal(china.kind, "next");
  assert.equal(china.nextDate, "2027-01-01");
  assert.match(china.label, /下一个：元旦/);
  assert.match(china.label, /2027-01-01/);
  const uk = rows.find((row) => row.id === "UK");
  assert.equal(uk.kind, "next");
  assert.equal(uk.nextDate, "2026-12-25");
  const nationalDay = holidaysOnDate(new Date("2026-10-01T04:00:00Z"), "zh").find((row) => row.id === "CN");
  assert.equal(nationalDay.kind, "holiday");
  assert.match(nationalDay.label, /国庆节/);
});

test("shifts an instant by signed seconds and calendar days", () => {
  const start = new Date("2026-12-23T00:00:00Z");
  const later = shiftInstant(start, 90, 2, "UTC");
  assert.equal(later.toISOString(), "2026-12-25T00:01:30.000Z");
  const earlier = shiftInstant(start, -30, -1, "UTC");
  assert.equal(earlier.toISOString(), "2026-12-21T23:59:30.000Z");
});

test("describes lunar date, zodiac, solar term, and holidays together", () => {
  const info = describeCalendar(new Date("2026-12-23T04:00:00Z"), "zh", "Asia/Shanghai");
  assert.equal(info.localDate, "2026-12-23");
  assert.equal(info.zodiac, "♑ 摩羯座");
  assert.match(info.lunarText, /年/);
  assert.match(info.solarTerm, /小寒/);
  assert.equal(info.holidays.length, 7);
});
