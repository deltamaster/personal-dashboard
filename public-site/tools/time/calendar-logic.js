(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TimeCalendarLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const CHINA_ZONE = "Asia/Shanghai";
  const LUNAR_INFO = [
    0x04bd8, 0x04ae0, 0x0a570, 0x054d5, 0x0d260, 0x0d950, 0x16554, 0x056a0, 0x09ad0, 0x055d2, 0x04ae0, 0x0a5b6, 0x0a4d0,
    0x0d250, 0x1d255, 0x0b540, 0x0d6a0, 0x0ada2, 0x095b0, 0x14977, 0x04970, 0x0a4b0, 0x0b4b5, 0x06a50, 0x06d40, 0x1ab54,
    0x02b60, 0x09570, 0x052f2, 0x04970, 0x06566, 0x0d4a0, 0x0ea50, 0x06e95, 0x05ad0, 0x02b60, 0x186e3, 0x092e0, 0x1c8d7,
    0x0c950, 0x0d4a0, 0x1d8a6, 0x0b550, 0x056a0, 0x1a5b4, 0x025d0, 0x092d0, 0x0d2b2, 0x0a950, 0x0b557, 0x06ca0, 0x0b550,
    0x15355, 0x04da0, 0x0a5b0, 0x14573, 0x052b0, 0x0a9a8, 0x0e950, 0x06aa0, 0x0aea6, 0x0ab50, 0x04b60, 0x0aae4, 0x0a570,
    0x05260, 0x0f263, 0x0d950, 0x05b57, 0x056a0, 0x096d0, 0x04dd5, 0x04ad0, 0x0a4d0, 0x0d4d4, 0x0d250, 0x0d558, 0x0b540,
    0x0b6a0, 0x195a6, 0x095b0, 0x049b0, 0x0a974, 0x0a4b0, 0x0b27a, 0x06a50, 0x06d40, 0x0af46, 0x0ab60, 0x09570, 0x04af5,
    0x04970, 0x064b0, 0x074a3, 0x0ea50, 0x06b58, 0x055c0, 0x0ab60, 0x096d5, 0x092e0, 0x0c960, 0x0d954, 0x0d4a0, 0x0da50,
    0x07552, 0x056a0, 0x0abb7, 0x025d0, 0x092d0, 0x0cab5, 0x0a950, 0x0b4a0, 0x0baa4, 0x0ad50, 0x055d9, 0x04ba0, 0x0a5b0,
    0x15176, 0x052b0, 0x0a930, 0x07954, 0x06aa0, 0x0ad50, 0x05b52, 0x04b60, 0x0a6e6, 0x0a4e0, 0x0d260, 0x0ea65, 0x0d530,
    0x05aa0, 0x076a3, 0x096d0, 0x04afb, 0x04ad0, 0x0a4d0, 0x1d0b6, 0x0d250, 0x0d520, 0x0dd45, 0x0b5a0, 0x056d0, 0x055b2,
    0x049b0, 0x0a577, 0x0a4b0, 0x0aa50, 0x1b255, 0x06d20, 0x0ada0, 0x14b63, 0x09370, 0x049f8, 0x04970, 0x064b0, 0x168a6,
    0x0ea50, 0x06b20, 0x1a6c4, 0x0aae0, 0x0a2e0, 0x0d2e3, 0x0c960, 0x0d557, 0x0d4a0, 0x0da50, 0x05d55, 0x056a0, 0x0a6d0,
    0x055d4, 0x052d0, 0x0a9b8, 0x0a950, 0x0b4a0, 0x0b6a6, 0x0ad50, 0x055a0, 0x0aba4, 0x0a5b0, 0x052b0, 0x0b273, 0x06930,
    0x07337, 0x06aa0, 0x0ad50, 0x14b55, 0x04b60, 0x0a570, 0x054e4, 0x0d160, 0x0e968, 0x0d520, 0x0daa0, 0x16aa6, 0x056d0,
    0x04ae0, 0x0a9d4, 0x0a2d0, 0x0d150, 0x0f252, 0x0d520,
  ];
  const STEMS_ZH = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
  const BRANCHES_ZH = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  const ANIMALS_ZH = ["鼠", "牛", "虎", "兔", "龙", "蛇", "马", "羊", "猴", "鸡", "狗", "猪"];
  const ANIMALS_EN = ["Rat", "Ox", "Tiger", "Rabbit", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig"];
  const LUNAR_MONTHS_ZH = ["正", "二", "三", "四", "五", "六", "七", "八", "九", "十", "冬", "腊"];
  const LUNAR_DAYS_ZH = [
    "初一", "初二", "初三", "初四", "初五", "初六", "初七", "初八", "初九", "初十",
    "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十",
    "廿一", "廿二", "廿三", "廿四", "廿五", "廿六", "廿七", "廿八", "廿九", "三十",
  ];
  const SOLAR_TERMS = [
    { key: "xiaohan", zh: "小寒", en: "Minor Cold", longitude: 285 },
    { key: "dahan", zh: "大寒", en: "Major Cold", longitude: 300 },
    { key: "lichun", zh: "立春", en: "Start of Spring", longitude: 315 },
    { key: "yushui", zh: "雨水", en: "Rain Water", longitude: 330 },
    { key: "jingzhe", zh: "惊蛰", en: "Awakening of Insects", longitude: 345 },
    { key: "chunfen", zh: "春分", en: "Spring Equinox", longitude: 0 },
    { key: "qingming", zh: "清明", en: "Pure Brightness", longitude: 15 },
    { key: "guyu", zh: "谷雨", en: "Grain Rain", longitude: 30 },
    { key: "lixia", zh: "立夏", en: "Start of Summer", longitude: 45 },
    { key: "xiaoman", zh: "小满", en: "Grain Buds", longitude: 60 },
    { key: "mangzhong", zh: "芒种", en: "Grain in Ear", longitude: 75 },
    { key: "xiazhi", zh: "夏至", en: "Summer Solstice", longitude: 90 },
    { key: "xiaoshu", zh: "小暑", en: "Minor Heat", longitude: 105 },
    { key: "dashu", zh: "大暑", en: "Major Heat", longitude: 120 },
    { key: "liqiu", zh: "立秋", en: "Start of Autumn", longitude: 135 },
    { key: "chushu", zh: "处暑", en: "End of Heat", longitude: 150 },
    { key: "bailu", zh: "白露", en: "White Dew", longitude: 165 },
    { key: "qiufen", zh: "秋分", en: "Autumn Equinox", longitude: 180 },
    { key: "hanlu", zh: "寒露", en: "Cold Dew", longitude: 195 },
    { key: "shuangjiang", zh: "霜降", en: "Frost Descent", longitude: 210 },
    { key: "lidong", zh: "立冬", en: "Start of Winter", longitude: 225 },
    { key: "xiaoxue", zh: "小雪", en: "Minor Snow", longitude: 240 },
    { key: "daxue", zh: "大雪", en: "Major Snow", longitude: 255 },
    { key: "dongzhi", zh: "冬至", en: "Winter Solstice", longitude: 270 },
  ];
  const WESTERN_SIGNS = [
    { key: "capricorn", zh: "摩羯座", en: "Capricorn", emoji: "♑", from: [12, 22] },
    { key: "aquarius", zh: "水瓶座", en: "Aquarius", emoji: "♒", from: [1, 20] },
    { key: "pisces", zh: "双鱼座", en: "Pisces", emoji: "♓", from: [2, 19] },
    { key: "aries", zh: "白羊座", en: "Aries", emoji: "♈", from: [3, 21] },
    { key: "taurus", zh: "金牛座", en: "Taurus", emoji: "♉", from: [4, 20] },
    { key: "gemini", zh: "双子座", en: "Gemini", emoji: "♊", from: [5, 21] },
    { key: "cancer", zh: "巨蟹座", en: "Cancer", emoji: "♋", from: [6, 22] },
    { key: "leo", zh: "狮子座", en: "Leo", emoji: "♌", from: [7, 23] },
    { key: "virgo", zh: "处女座", en: "Virgo", emoji: "♍", from: [8, 23] },
    { key: "libra", zh: "天秤座", en: "Libra", emoji: "♎", from: [9, 23] },
    { key: "scorpio", zh: "天蝎座", en: "Scorpio", emoji: "♏", from: [10, 24] },
    { key: "sagittarius", zh: "射手座", en: "Sagittarius", emoji: "♐", from: [11, 22] },
    { key: "capricorn", zh: "摩羯座", en: "Capricorn", emoji: "♑", from: [12, 22] },
  ];
  const REGIONS = [
    { id: "CN", zone: "Asia/Shanghai", zh: "中国大陆", en: "Mainland China" },
    { id: "US", zone: "America/New_York", zh: "美国", en: "United States" },
    { id: "UK", zone: "Europe/London", zh: "英国", en: "United Kingdom" },
    { id: "IN", zone: "Asia/Kolkata", zh: "印度", en: "India" },
    { id: "JP", zone: "Asia/Tokyo", zh: "日本", en: "Japan" },
    { id: "HK", zone: "Asia/Hong_Kong", zh: "香港", en: "Hong Kong" },
    { id: "SG", zone: "Asia/Singapore", zh: "新加坡", en: "Singapore" },
  ];

  function pad(value, size) {
    return String(value).padStart(size, "0");
  }

  function ymdKey(year, month, day) {
    return `${year}-${pad(month, 2)}-${pad(day, 2)}`;
  }

  function zonedParts(date, timeZone) {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    return Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));
  }

  function zonedYmd(date, timeZone) {
    const parts = zonedParts(date, timeZone);
    return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day), key: `${parts.year}-${parts.month}-${parts.day}` };
  }

  function weekdayIndex(year, month, day) {
    return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  }

  function addDays(year, month, day, delta) {
    const next = new Date(Date.UTC(year, month - 1, day + delta));
    return { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1, day: next.getUTCDate() };
  }

  function leapYear(year) {
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  }

  function lunarYearDays(year) {
    let sum = 348;
    const info = LUNAR_INFO[year - 1900];
    for (let bit = 0x8000; bit > 0x8; bit >>= 1) sum += info & bit ? 1 : 0;
    return sum + leapDays(year);
  }

  function leapMonth(year) {
    return LUNAR_INFO[year - 1900] & 0xf;
  }

  function leapDays(year) {
    if (!leapMonth(year)) return 0;
    return LUNAR_INFO[year - 1900] & 0x10000 ? 30 : 29;
  }

  function monthDays(year, month) {
    return LUNAR_INFO[year - 1900] & (0x10000 >> month) ? 30 : 29;
  }

  function solarToLunar(year, month, day) {
    if (year < 1900 || year > 2100) return null;
    let offset = Math.round((Date.UTC(year, month - 1, day) - Date.UTC(1900, 0, 31)) / 86400000);
    let lunarYear = 1900;
    let daysInYear = 0;
    for (; lunarYear < 2101 && offset > 0; lunarYear += 1) {
      daysInYear = lunarYearDays(lunarYear);
      offset -= daysInYear;
    }
    if (offset < 0) {
      offset += daysInYear;
      lunarYear -= 1;
    }
    const leap = leapMonth(lunarYear);
    let isLeap = false;
    let lunarMonth = 1;
    let daysInMonth = 0;
    for (; lunarMonth < 13 && offset > 0; lunarMonth += 1) {
      if (leap > 0 && lunarMonth === leap + 1 && !isLeap) {
        lunarMonth -= 1;
        isLeap = true;
        daysInMonth = leapDays(lunarYear);
      } else {
        daysInMonth = monthDays(lunarYear, lunarMonth);
      }
      if (isLeap && lunarMonth === leap + 1) isLeap = false;
      offset -= daysInMonth;
    }
    if (offset === 0 && leap > 0 && lunarMonth === leap + 1) {
      if (isLeap) isLeap = false;
      else {
        isLeap = true;
        lunarMonth -= 1;
      }
    }
    if (offset < 0) {
      offset += daysInMonth;
      lunarMonth -= 1;
    }
    return {
      year: lunarYear,
      month: lunarMonth,
      day: offset + 1,
      leap: isLeap,
    };
  }

  function lunarToSolar(lunarYear, lunarMonth, lunarDay, leap) {
    if (lunarYear < 1900 || lunarYear > 2100) return null;
    let offset = 0;
    for (let year = 1900; year < lunarYear; year += 1) offset += lunarYearDays(year);
    const leapM = leapMonth(lunarYear);
    for (let month = 1; month < lunarMonth; month += 1) {
      offset += monthDays(lunarYear, month);
      if (leapM === month) offset += leapDays(lunarYear);
    }
    if (leap && leapM === lunarMonth) offset += monthDays(lunarYear, lunarMonth);
    offset += lunarDay - 1;
    const solar = new Date(Date.UTC(1900, 0, 31) + offset * 86400000);
    return { year: solar.getUTCFullYear(), month: solar.getUTCMonth() + 1, day: solar.getUTCDate() };
  }

  function ganzhiYear(lunarYear) {
    const stem = STEMS_ZH[(lunarYear - 4) % 10];
    const branch = BRANCHES_ZH[(lunarYear - 4) % 12];
    return {
      zh: `${stem}${branch}`,
      animalZh: ANIMALS_ZH[(lunarYear - 4) % 12],
      animalEn: ANIMALS_EN[(lunarYear - 4) % 12],
    };
  }

  function formatLunar(lunar, lang) {
    if (!lunar) return lang === "zh" ? "超出农历范围" : "Outside the lunar range";
    const ganzhi = ganzhiYear(lunar.year);
    if (lang === "zh") {
      const leap = lunar.leap ? "闰" : "";
      return `${ganzhi.zh}${ganzhi.animalZh}年 ${leap}${LUNAR_MONTHS_ZH[lunar.month - 1]}月${LUNAR_DAYS_ZH[lunar.day - 1]}`;
    }
    const leap = lunar.leap ? "leap " : "";
    return `${ganzhi.animalEn} year ${lunar.year}, ${leap}month ${lunar.month}, day ${lunar.day}`;
  }

  function westernZodiac(month, day) {
    const stamp = month * 100 + day;
    for (let i = 1; i < WESTERN_SIGNS.length; i += 1) {
      const start = WESTERN_SIGNS[i].from[0] * 100 + WESTERN_SIGNS[i].from[1];
      if (stamp < start) return WESTERN_SIGNS[i - 1];
    }
    return WESTERN_SIGNS[WESTERN_SIGNS.length - 1];
  }

  function julianDay(date) {
    return date.getTime() / 86400000 + 2440587.5;
  }

  function solarLongitude(jd) {
    const t = (jd - 2451545.0) / 36525;
    const l0 = 280.46646 + 36000.76983 * t + 0.0003032 * t * t;
    const m = 357.52911 + 35999.05029 * t - 0.0001537 * t * t;
    const mRad = (m * Math.PI) / 180;
    const c =
      (1.914602 - 0.004817 * t - 0.000014 * t * t) * Math.sin(mRad) +
      (0.019993 - 0.000101 * t) * Math.sin(2 * mRad) +
      0.000289 * Math.sin(3 * mRad);
    const omega = 125.04 - 1934.136 * t;
    const lambda = l0 + c - 0.00569 - 0.00478 * Math.sin((omega * Math.PI) / 180);
    return ((lambda % 360) + 360) % 360;
  }

  function longitudeDelta(current, target) {
    return ((current - target + 540) % 360) - 180;
  }

  const SOLAR_TERM_GUESS = {
    xiaohan: [1, 5],
    dahan: [1, 20],
    lichun: [2, 4],
    yushui: [2, 19],
    jingzhe: [3, 6],
    chunfen: [3, 21],
    qingming: [4, 5],
    guyu: [4, 20],
    lixia: [5, 6],
    xiaoman: [5, 21],
    mangzhong: [6, 6],
    xiazhi: [6, 21],
    xiaoshu: [7, 7],
    dashu: [7, 23],
    liqiu: [8, 8],
    chushu: [8, 23],
    bailu: [9, 8],
    qiufen: [9, 23],
    hanlu: [10, 8],
    shuangjiang: [10, 23],
    lidong: [11, 7],
    xiaoxue: [11, 22],
    daxue: [12, 7],
    dongzhi: [12, 22],
  };

  function findSolarTermInstant(year, term) {
    const guess = SOLAR_TERM_GUESS[term.key];
    let start = Date.UTC(year, guess[0] - 1, guess[1]) - 10 * 86400000;
    let end = start + 20 * 86400000;
    for (let i = 0; i < 40; i += 1) {
      const mid = (start + end) / 2;
      const delta = longitudeDelta(solarLongitude(julianDay(new Date(mid))), term.longitude);
      if (delta < 0) start = mid;
      else end = mid;
    }
    return new Date((start + end) / 2);
  }

  function solarTermsForYear(year) {
    return SOLAR_TERMS.map((term) => {
      const instant = findSolarTermInstant(year, term);
      const china = zonedYmd(instant, CHINA_ZONE);
      return { ...term, instant, chinaDate: china.key, china };
    });
  }

  function describeSolarTerm(date, lang) {
    const year = zonedYmd(date, CHINA_ZONE).year;
    const terms = [...solarTermsForYear(year - 1), ...solarTermsForYear(year), ...solarTermsForYear(year + 1)].sort(
      (a, b) => a.instant - b.instant
    );
    let current = terms[0];
    let next = terms[terms.length - 1];
    for (let i = 0; i < terms.length; i += 1) {
      if (terms[i].instant <= date) current = terms[i];
      if (terms[i].instant > date) {
        next = terms[i];
        break;
      }
    }
    const today = zonedYmd(date, CHINA_ZONE).key;
    const todayTerm = terms.find((term) => term.chinaDate === today);
    const onTermDay = Boolean(todayTerm);
    if (todayTerm) current = todayTerm;
    const shown = onTermDay ? current : next;
    const name = lang === "zh" ? shown.zh : shown.en;
    const currentName = lang === "zh" ? current.zh : current.en;
    return {
      current,
      next,
      onTermDay,
      label:
        lang === "zh"
          ? onTermDay
            ? `${name}（今日）`
            : `当前${currentName}，下一个${name} ${next.chinaDate}`
          : onTermDay
            ? `${name} (today)`
            : `Currently ${currentName}; next ${name} on ${next.chinaDate}`,
    };
  }

  function nthWeekday(year, month, weekday, nth) {
    const first = weekdayIndex(year, month, 1);
    const day = 1 + ((weekday - first + 7) % 7) + (nth - 1) * 7;
    return { year, month, day };
  }

  function lastWeekday(year, month, weekday) {
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const last = weekdayIndex(year, month, lastDay);
    return { year, month, day: lastDay - ((last - weekday + 7) % 7) };
  }

  function easterSunday(year) {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return { year, month, day };
  }

  function observedUs(year, month, day) {
    const weekday = weekdayIndex(year, month, day);
    if (weekday === 6) return addDays(year, month, day, -1);
    if (weekday === 0) return addDays(year, month, day, 1);
    return { year, month, day };
  }

  function observedUk(year, month, day, taken) {
    let cursor = { year, month, day };
    while (weekdayIndex(cursor.year, cursor.month, cursor.day) === 0 || weekdayIndex(cursor.year, cursor.month, cursor.day) === 6 || taken.has(ymdKey(cursor.year, cursor.month, cursor.day))) {
      cursor = addDays(cursor.year, cursor.month, cursor.day, 1);
    }
    return cursor;
  }

  function holiday(map, year, month, day, zh, en, kind) {
    const key = ymdKey(year, month, day);
    const item = { zh, en, kind: kind || "holiday" };
    if (!map[key]) map[key] = [];
    map[key].push(item);
  }

  function chinaOfficial() {
    return {
      2025: {
        holidays: {
          "2025-01-01": ["元旦", "New Year's Day"],
          "2025-01-28": ["春节", "Spring Festival"],
          "2025-01-29": ["春节", "Spring Festival"],
          "2025-01-30": ["春节", "Spring Festival"],
          "2025-01-31": ["春节", "Spring Festival"],
          "2025-02-01": ["春节", "Spring Festival"],
          "2025-02-02": ["春节", "Spring Festival"],
          "2025-02-03": ["春节", "Spring Festival"],
          "2025-02-04": ["春节", "Spring Festival"],
          "2025-04-04": ["清明节", "Qingming Festival"],
          "2025-04-05": ["清明节", "Qingming Festival"],
          "2025-04-06": ["清明节", "Qingming Festival"],
          "2025-05-01": ["劳动节", "Labour Day"],
          "2025-05-02": ["劳动节", "Labour Day"],
          "2025-05-03": ["劳动节", "Labour Day"],
          "2025-05-04": ["劳动节", "Labour Day"],
          "2025-05-05": ["劳动节", "Labour Day"],
          "2025-05-31": ["端午节", "Dragon Boat Festival"],
          "2025-06-01": ["端午节", "Dragon Boat Festival"],
          "2025-06-02": ["端午节", "Dragon Boat Festival"],
          "2025-10-01": ["国庆节 / 中秋节", "National Day / Mid-Autumn Festival"],
          "2025-10-02": ["国庆节 / 中秋节", "National Day / Mid-Autumn Festival"],
          "2025-10-03": ["国庆节 / 中秋节", "National Day / Mid-Autumn Festival"],
          "2025-10-04": ["国庆节 / 中秋节", "National Day / Mid-Autumn Festival"],
          "2025-10-05": ["国庆节 / 中秋节", "National Day / Mid-Autumn Festival"],
          "2025-10-06": ["国庆节", "National Day"],
          "2025-10-07": ["国庆节", "National Day"],
          "2025-10-08": ["国庆节", "National Day"],
        },
        workdays: {
          "2025-01-26": ["春节调休上班", "Spring Festival makeup workday"],
          "2025-02-08": ["春节调休上班", "Spring Festival makeup workday"],
          "2025-04-27": ["劳动节调休上班", "Labour Day makeup workday"],
          "2025-09-28": ["国庆节调休上班", "National Day makeup workday"],
          "2025-10-11": ["国庆节调休上班", "National Day makeup workday"],
        },
      },
      2026: {
        holidays: {
          "2026-01-01": ["元旦", "New Year's Day"],
          "2026-01-02": ["元旦", "New Year's Day"],
          "2026-01-03": ["元旦", "New Year's Day"],
          "2026-02-15": ["春节", "Spring Festival"],
          "2026-02-16": ["春节", "Spring Festival"],
          "2026-02-17": ["春节", "Spring Festival"],
          "2026-02-18": ["春节", "Spring Festival"],
          "2026-02-19": ["春节", "Spring Festival"],
          "2026-02-20": ["春节", "Spring Festival"],
          "2026-02-21": ["春节", "Spring Festival"],
          "2026-02-22": ["春节", "Spring Festival"],
          "2026-02-23": ["春节", "Spring Festival"],
          "2026-04-04": ["清明节", "Qingming Festival"],
          "2026-04-05": ["清明节", "Qingming Festival"],
          "2026-04-06": ["清明节", "Qingming Festival"],
          "2026-05-01": ["劳动节", "Labour Day"],
          "2026-05-02": ["劳动节", "Labour Day"],
          "2026-05-03": ["劳动节", "Labour Day"],
          "2026-05-04": ["劳动节", "Labour Day"],
          "2026-05-05": ["劳动节", "Labour Day"],
          "2026-06-19": ["端午节", "Dragon Boat Festival"],
          "2026-06-20": ["端午节", "Dragon Boat Festival"],
          "2026-06-21": ["端午节", "Dragon Boat Festival"],
          "2026-09-25": ["中秋节", "Mid-Autumn Festival"],
          "2026-09-26": ["中秋节", "Mid-Autumn Festival"],
          "2026-09-27": ["中秋节", "Mid-Autumn Festival"],
          "2026-10-01": ["国庆节", "National Day"],
          "2026-10-02": ["国庆节", "National Day"],
          "2026-10-03": ["国庆节", "National Day"],
          "2026-10-04": ["国庆节", "National Day"],
          "2026-10-05": ["国庆节", "National Day"],
          "2026-10-06": ["国庆节", "National Day"],
          "2026-10-07": ["国庆节", "National Day"],
        },
        workdays: {
          "2026-01-04": ["元旦调休上班", "New Year makeup workday"],
          "2026-02-14": ["春节调休上班", "Spring Festival makeup workday"],
          "2026-02-28": ["春节调休上班", "Spring Festival makeup workday"],
          "2026-05-09": ["劳动节调休上班", "Labour Day makeup workday"],
          "2026-09-20": ["国庆节调休上班", "National Day makeup workday"],
          "2026-10-10": ["国庆节调休上班", "National Day makeup workday"],
        },
      },
      2027: {
        holidays: {
          "2027-01-01": ["元旦", "New Year's Day"],
          "2027-01-02": ["元旦", "New Year's Day"],
          "2027-01-03": ["元旦", "New Year's Day"],
          "2027-02-05": ["春节", "Spring Festival"],
          "2027-02-06": ["春节", "Spring Festival"],
          "2027-02-07": ["春节", "Spring Festival"],
          "2027-02-08": ["春节", "Spring Festival"],
          "2027-02-09": ["春节", "Spring Festival"],
          "2027-02-10": ["春节", "Spring Festival"],
          "2027-02-11": ["春节", "Spring Festival"],
          "2027-02-12": ["春节", "Spring Festival"],
          "2027-02-13": ["春节", "Spring Festival"],
          "2027-04-03": ["清明节", "Qingming Festival"],
          "2027-04-04": ["清明节", "Qingming Festival"],
          "2027-04-05": ["清明节", "Qingming Festival"],
          "2027-05-01": ["劳动节", "Labour Day"],
          "2027-05-02": ["劳动节", "Labour Day"],
          "2027-05-03": ["劳动节", "Labour Day"],
          "2027-05-04": ["劳动节", "Labour Day"],
          "2027-05-05": ["劳动节", "Labour Day"],
          "2027-06-09": ["端午节", "Dragon Boat Festival"],
          "2027-09-15": ["中秋节", "Mid-Autumn Festival"],
          "2027-10-01": ["国庆节", "National Day"],
          "2027-10-02": ["国庆节", "National Day"],
          "2027-10-03": ["国庆节", "National Day"],
          "2027-10-04": ["国庆节", "National Day"],
          "2027-10-05": ["国庆节", "National Day"],
          "2027-10-06": ["国庆节", "National Day"],
          "2027-10-07": ["国庆节", "National Day"],
        },
        workdays: {
          "2027-01-31": ["春节调休上班", "Spring Festival makeup workday"],
          "2027-02-14": ["春节调休上班", "Spring Festival makeup workday"],
          "2027-05-08": ["劳动节调休上班", "Labour Day makeup workday"],
          "2027-09-26": ["国庆节调休上班", "National Day makeup workday"],
          "2027-10-09": ["国庆节调休上班", "National Day makeup workday"],
        },
      },
    };
  }

  function qingmingDay(year) {
    const term = solarTermsForYear(year).find((item) => item.key === "qingming");
    return term.china;
  }

  function chinaHolidays(year) {
    const official = chinaOfficial()[year];
    const map = {};
    if (official) {
      Object.entries(official.holidays).forEach(([key, names]) => {
        const [y, m, d] = key.split("-").map(Number);
        holiday(map, y, m, d, names[0], names[1]);
      });
      Object.entries(official.workdays).forEach(([key, names]) => {
        const [y, m, d] = key.split("-").map(Number);
        holiday(map, y, m, d, names[0], names[1], "workday");
      });
      addChinaRegional(map, year);
      return map;
    }
    holiday(map, year, 1, 1, "元旦", "New Year's Day");
    const spring = lunarToSolar(year, 1, 1, false);
    if (spring) holiday(map, spring.year, spring.month, spring.day, "春节", "Spring Festival");
    const qingming = qingmingDay(year);
    holiday(map, qingming.year, qingming.month, qingming.day, "清明节", "Qingming Festival");
    holiday(map, year, 5, 1, "劳动节", "Labour Day");
    const dragon = lunarToSolar(year, 5, 5, false);
    if (dragon) holiday(map, dragon.year, dragon.month, dragon.day, "端午节", "Dragon Boat Festival");
    const midAutumn = lunarToSolar(year, 8, 15, false);
    if (midAutumn) holiday(map, midAutumn.year, midAutumn.month, midAutumn.day, "中秋节", "Mid-Autumn Festival");
    holiday(map, year, 10, 1, "国庆节", "National Day");
    addChinaRegional(map, year);
    return map;
  }

  function addChinaRegional(map, year) {
    holiday(map, year, 3, 8, "妇女节（妇女放假半天）", "International Women's Day (half day for women)");
    holiday(map, year, 5, 4, "青年节（14周岁以上青年放假半天）", "Youth Day (half day for youths aged 14 and over)");
    holiday(map, year, 6, 1, "儿童节（不满14周岁的少年儿童放假1天）", "Children's Day (1 day for children under 14)");
    holiday(map, year, 8, 1, "建军节（现役军人放假半天）", "Army Day (half day for service members)");
    const listed = CHINA_REGIONAL[year];
    if (listed) {
      listed.forEach(([key, zh, en]) => {
        const [y, m, d] = key.split("-").map(Number);
        holiday(map, y, m, d, zh, en);
      });
    }
    if (!CHINA_REGIONAL_GUANGXI[year]) {
      const festival = lunarToSolar(year, 3, 3, false);
      if (festival) holiday(map, festival.year, festival.month, festival.day, "三月三（广西壮族，节日当天）", "San Yue San (Guangxi Zhuang, festival day)");
    }
  }

  const CHINA_REGIONAL_GUANGXI = { 2025: true, 2026: true };

  const CHINA_REGIONAL = {
    2025: [
      ["2025-01-23", "州庆（云南西双版纳）", "Prefecture anniversary (Xishuangbanna, Yunnan)"],
      ["2025-01-24", "州庆（云南西双版纳）", "Prefecture anniversary (Xishuangbanna, Yunnan)"],
      ["2025-02-27", "藏历新年（西藏）", "Tibetan New Year (Tibet)"],
      ["2025-02-28", "藏历新年（西藏）", "Tibetan New Year (Tibet)"],
      ["2025-03-01", "藏历新年（西藏）", "Tibetan New Year (Tibet)"],
      ["2025-03-02", "藏历新年（西藏）", "Tibetan New Year (Tibet)"],
      ["2025-03-03", "藏历新年（西藏）", "Tibetan New Year (Tibet)"],
      ["2025-03-04", "藏历新年（西藏）", "Tibetan New Year (Tibet)"],
      ["2025-03-29", "肉孜节（新疆）", "Roza Festival (Xinjiang)"],
      ["2025-03-30", "肉孜节（新疆）", "Roza Festival (Xinjiang)"],
      ["2025-03-31", "肉孜节（新疆）", "Roza Festival (Xinjiang)"],
      ["2025-03-31", "开斋节（宁夏）", "Eid al-Fitr (Ningxia)"],
      ["2025-03-31", "三月三（广西壮族）", "San Yue San (Guangxi Zhuang)"],
      ["2025-04-01", "开斋节（宁夏）", "Eid al-Fitr (Ningxia)"],
      ["2025-04-01", "三月三（广西壮族）", "San Yue San (Guangxi Zhuang)"],
      ["2025-04-14", "泼水节（云南西双版纳）", "Water-Splashing Festival (Xishuangbanna, Yunnan)"],
      ["2025-04-15", "泼水节（云南西双版纳）", "Water-Splashing Festival (Xishuangbanna, Yunnan)"],
      ["2025-04-16", "泼水节（云南西双版纳）", "Water-Splashing Festival (Xishuangbanna, Yunnan)"],
      ["2025-06-06", "古尔邦节（新疆）", "Corban Festival (Xinjiang)"],
      ["2025-06-07", "古尔邦节（新疆）", "Corban Festival (Xinjiang)"],
      ["2025-06-08", "古尔邦节（新疆）", "Corban Festival (Xinjiang)"],
      ["2025-06-09", "古尔邦节（新疆）", "Corban Festival (Xinjiang)"],
      ["2025-06-10", "古尔邦节（新疆）", "Corban Festival (Xinjiang)"],
      ["2025-06-06", "古尔邦节（宁夏）", "Corban Festival (Ningxia)"],
      ["2025-08-25", "雪顿节（拉萨）", "Shoton Festival (Lhasa)"],
    ],
    2026: [
      ["2026-01-22", "州庆（云南西双版纳）", "Prefecture anniversary (Xishuangbanna, Yunnan)"],
      ["2026-01-23", "州庆（云南西双版纳）", "Prefecture anniversary (Xishuangbanna, Yunnan)"],
      ["2026-02-18", "藏历新年（西藏）", "Tibetan New Year (Tibet)"],
      ["2026-02-24", "藏历新年（西藏）", "Tibetan New Year (Tibet)"],
      ["2026-02-25", "藏历新年（西藏）", "Tibetan New Year (Tibet)"],
      ["2026-02-26", "藏历新年（西藏）", "Tibetan New Year (Tibet)"],
      ["2026-02-25", "阔时节（云南德宏，傈僳族）", "Kuoshi Festival (Dehong, Yunnan, Lisu)"],
      ["2026-02-26", "阔时节（云南德宏，傈僳族）", "Kuoshi Festival (Dehong, Yunnan, Lisu)"],
      ["2026-03-02", "目瑙纵歌节（云南德宏）", "Munao Zongge Festival (Dehong, Yunnan)"],
      ["2026-03-03", "目瑙纵歌节（云南德宏）", "Munao Zongge Festival (Dehong, Yunnan)"],
      ["2026-03-19", "阿露窝罗节（云南德宏，阿昌族）", "Aluwoluo Festival (Dehong, Yunnan, Achang)"],
      ["2026-03-20", "阿露窝罗节（云南德宏，阿昌族）", "Aluwoluo Festival (Dehong, Yunnan, Achang)"],
      ["2026-03-20", "肉孜节（新疆）", "Roza Festival (Xinjiang)"],
      ["2026-03-21", "肉孜节（新疆）", "Roza Festival (Xinjiang)"],
      ["2026-03-21", "开斋节（宁夏）", "Eid al-Fitr (Ningxia)"],
      ["2026-03-22", "肉孜节（新疆）", "Roza Festival (Xinjiang)"],
      ["2026-04-13", "泼水节（云南西双版纳、德宏）", "Water-Splashing Festival (Xishuangbanna and Dehong, Yunnan)"],
      ["2026-04-14", "泼水节（云南西双版纳、德宏）", "Water-Splashing Festival (Xishuangbanna and Dehong, Yunnan)"],
      ["2026-04-15", "泼水节（云南西双版纳）", "Water-Splashing Festival (Xishuangbanna, Yunnan)"],
      ["2026-04-17", "三月三（广西壮族）", "San Yue San (Guangxi Zhuang)"],
      ["2026-04-18", "三月三（广西壮族）", "San Yue San (Guangxi Zhuang)"],
      ["2026-04-19", "三月三（广西壮族）", "San Yue San (Guangxi Zhuang)"],
      ["2026-04-20", "三月三（广西壮族）", "San Yue San (Guangxi Zhuang)"],
      ["2026-05-27", "古尔邦节（新疆、宁夏）", "Corban Festival (Xinjiang and Ningxia)"],
      ["2026-05-28", "古尔邦节（新疆、宁夏）", "Corban Festival (Xinjiang and Ningxia)"],
      ["2026-05-29", "古尔邦节（新疆）", "Corban Festival (Xinjiang)"],
      ["2026-05-30", "古尔邦节（新疆）", "Corban Festival (Xinjiang)"],
      ["2026-05-31", "古尔邦节（新疆）", "Corban Festival (Xinjiang)"],
      ["2026-07-23", "州庆（云南德宏）", "Prefecture anniversary (Dehong, Yunnan)"],
      ["2026-07-24", "州庆（云南德宏）", "Prefecture anniversary (Dehong, Yunnan)"],
      ["2026-08-14", "雪顿节（拉萨）", "Shoton Festival (Lhasa)"],
    ],
    2027: [
      ["2027-01-25", "州庆（云南西双版纳）", "Prefecture anniversary (Xishuangbanna, Yunnan)"],
      ["2027-01-26", "州庆（云南西双版纳）", "Prefecture anniversary (Xishuangbanna, Yunnan)"],
      ["2027-03-10", "开斋节（宁夏）", "Eid al-Fitr (Ningxia)"],
      ["2027-03-11", "开斋节（宁夏）", "Eid al-Fitr (Ningxia)"],
      ["2027-04-13", "泼水节（云南西双版纳）", "Water-Splashing Festival (Xishuangbanna, Yunnan)"],
      ["2027-04-14", "泼水节（云南西双版纳）", "Water-Splashing Festival (Xishuangbanna, Yunnan)"],
      ["2027-04-15", "泼水节（云南西双版纳）", "Water-Splashing Festival (Xishuangbanna, Yunnan)"],
      ["2027-05-17", "古尔邦节（宁夏）", "Corban Festival (Ningxia)"],
      ["2027-05-18", "古尔邦节（宁夏）", "Corban Festival (Ningxia)"],
    ],
  };

  function usHolidays(year) {
    const map = {};
    const addObserved = (month, day, zh, en) => {
      const observed = observedUs(year, month, day);
      holiday(map, observed.year, observed.month, observed.day, zh, en);
      if (observed.month !== month || observed.day !== day) holiday(map, year, month, day, `${zh}（法定日）`, `${en} (actual)` , "observance");
    };
    addObserved(1, 1, "元旦", "New Year's Day");
    const mlk = nthWeekday(year, 1, 1, 3);
    holiday(map, mlk.year, mlk.month, mlk.day, "马丁·路德·金日", "Martin Luther King Jr. Day");
    const presidents = nthWeekday(year, 2, 1, 3);
    holiday(map, presidents.year, presidents.month, presidents.day, "华盛顿诞辰", "Washington's Birthday");
    const memorial = lastWeekday(year, 5, 1);
    holiday(map, memorial.year, memorial.month, memorial.day, "阵亡将士纪念日", "Memorial Day");
    addObserved(6, 19, "六月节", "Juneteenth");
    addObserved(7, 4, "独立日", "Independence Day");
    const labor = nthWeekday(year, 9, 1, 1);
    holiday(map, labor.year, labor.month, labor.day, "劳动节", "Labor Day");
    const columbus = nthWeekday(year, 10, 1, 2);
    holiday(map, columbus.year, columbus.month, columbus.day, "哥伦布日", "Columbus Day");
    addObserved(11, 11, "退伍军人节", "Veterans Day");
    const thanksgiving = nthWeekday(year, 11, 4, 4);
    holiday(map, thanksgiving.year, thanksgiving.month, thanksgiving.day, "感恩节", "Thanksgiving Day");
    addObserved(12, 25, "圣诞节", "Christmas Day");
    const nextNewYear = observedUs(year + 1, 1, 1);
    if (nextNewYear.year === year) holiday(map, nextNewYear.year, nextNewYear.month, nextNewYear.day, "元旦（补假）", "New Year's Day (observed)");
    addUsRegional(map, year);
    return map;
  }

  function observedFixed(year, month, day) {
    const weekday = weekdayIndex(year, month, day);
    if (weekday === 6) return addDays(year, month, day, -1);
    if (weekday === 0) return addDays(year, month, day, 1);
    return { year, month, day };
  }

  function addUsRegional(map, year) {
    const patriots = nthWeekday(year, 4, 1, 3);
    holiday(map, patriots.year, patriots.month, patriots.day, "爱国者日（马萨诸塞、缅因）", "Patriots' Day (Massachusetts and Maine)");
    const seward = lastWeekday(year, 3, 1);
    holiday(map, seward.year, seward.month, seward.day, "苏厄德日（阿拉斯加）", "Seward's Day (Alaska)");
    const alaska = observedFixed(year, 10, 18);
    holiday(map, alaska.year, alaska.month, alaska.day, "阿拉斯加日（阿拉斯加）", "Alaska Day (Alaska)");
    const pioneer = observedFixed(year, 7, 24);
    holiday(map, pioneer.year, pioneer.month, pioneer.day, "先锋日（犹他）", "Pioneer Day (Utah)");
    const kuhio = observedFixed(year, 3, 26);
    holiday(map, kuhio.year, kuhio.month, kuhio.day, "库希奥王子日（夏威夷）", "Prince Kuhio Day (Hawaii)");
    const kamehameha = observedFixed(year, 6, 11);
    holiday(map, kamehameha.year, kamehameha.month, kamehameha.day, "卡美哈梅哈国王日（夏威夷）", "King Kamehameha Day (Hawaii)");
    const statehood = nthWeekday(year, 8, 5, 3);
    holiday(map, statehood.year, statehood.month, statehood.day, "建州日（夏威夷）", "Statehood Day (Hawaii)");
    const easter = easterSunday(year);
    const goodFriday = addDays(easter.year, easter.month, easter.day, -2);
    holiday(map, goodFriday.year, goodFriday.month, goodFriday.day, "耶稣受难日（夏威夷、犹他）", "Good Friday (Hawaii and Utah)");
    const lincoln = observedFixed(year, 2, 12);
    holiday(map, lincoln.year, lincoln.month, lincoln.day, "林肯日（加利福尼亚）", "Lincoln Day (California)");
    const farmworkers = observedFixed(year, 3, 31);
    if (year >= 2026) holiday(map, farmworkers.year, farmworkers.month, farmworkers.day, "农场工人日（加利福尼亚）", "Farmworkers Day (California)");
    else holiday(map, farmworkers.year, farmworkers.month, farmworkers.day, "塞萨尔·查韦斯日（加利福尼亚）", "Cesar Chavez Day (California)");
    const admission = observedFixed(year, 9, 9);
    holiday(map, admission.year, admission.month, admission.day, "加入联邦日（加利福尼亚）", "Admission Day (California)");
    const nativeAmerican = nthWeekday(year, 9, 5, 4);
    holiday(map, nativeAmerican.year, nativeAmerican.month, nativeAmerican.day, "美洲原住民日（加利福尼亚）", "Native American Day (California)");
    const evacuation = observedFixed(year, 3, 17);
    holiday(map, evacuation.year, evacuation.month, evacuation.day, "撤离日（马萨诸塞萨福克县）", "Evacuation Day (Suffolk County, Massachusetts)");
    const bunker = observedFixed(year, 6, 17);
    holiday(map, bunker.year, bunker.month, bunker.day, "邦克山日（马萨诸塞萨福克县）", "Bunker Hill Day (Suffolk County, Massachusetts)");
    const indigenous = nthWeekday(year, 10, 1, 2);
    holiday(map, indigenous.year, indigenous.month, indigenous.day, "原住民日（缅因）", "Indigenous Peoples' Day (Maine)");
  }

  function ukHolidays(year) {
    const map = {};
    const taken = new Set();
    const add = (date, zh, en) => {
      holiday(map, date.year, date.month, date.day, zh, en);
      taken.add(ymdKey(date.year, date.month, date.day));
    };
    add(observedUk(year, 1, 1, taken), "元旦", "New Year's Day");
    const easter = easterSunday(year);
    const goodFriday = addDays(easter.year, easter.month, easter.day, -2);
    const easterMonday = addDays(easter.year, easter.month, easter.day, 1);
    add(goodFriday, "耶稣受难日", "Good Friday");
    add(easterMonday, "复活节星期一（英格兰、威尔士、北爱尔兰）", "Easter Monday (England, Wales and Northern Ireland)");
    add(nthWeekday(year, 5, 1, 1), "五月初银行假日", "Early May bank holiday");
    add(lastWeekday(year, 5, 1), "春季银行假日", "Spring bank holiday");
    add(lastWeekday(year, 8, 1), "夏季银行假日（英格兰、威尔士、北爱尔兰）", "Summer bank holiday (England, Wales and Northern Ireland)");
    add(observedUk(year, 12, 25, taken), "圣诞节", "Christmas Day");
    add(observedUk(year, 12, 26, taken), "节礼日", "Boxing Day");
    const scotlandNewYear = observedUk(year, 1, 2, new Set());
    holiday(map, scotlandNewYear.year, scotlandNewYear.month, scotlandNewYear.day, "1月2日（苏格兰）", "2 January (Scotland)");
    const scotlandSummer = nthWeekday(year, 8, 1, 1);
    holiday(map, scotlandSummer.year, scotlandSummer.month, scotlandSummer.day, "夏季银行假日（苏格兰）", "Summer bank holiday (Scotland)");
    const andrew = observedUk(year, 11, 30, new Set());
    holiday(map, andrew.year, andrew.month, andrew.day, "圣安德鲁日（苏格兰）", "St Andrew's Day (Scotland)");
    const patrick = observedUk(year, 3, 17, new Set());
    holiday(map, patrick.year, patrick.month, patrick.day, "圣帕特里克日（北爱尔兰）", "St Patrick's Day (Northern Ireland)");
    const boyne = observedUk(year, 7, 12, new Set());
    holiday(map, boyne.year, boyne.month, boyne.day, "博因河战役纪念日（北爱尔兰）", "Battle of the Boyne (Northern Ireland)");
    if (year === 2026) holiday(map, 2026, 6, 15, "世界杯银行假日（苏格兰）", "World Cup bank holiday (Scotland)");
    return map;
  }

  const INDIA_GAZETTED = {
    2025: [
      ["2025-01-26", "共和国日", "Republic Day"],
      ["2025-02-26", "湿婆之夜", "Maha Shivaratri"],
      ["2025-03-14", "洒红节", "Holi"],
      ["2025-03-31", "开斋节", "Id-ul-Fitr"],
      ["2025-04-10", "马哈维尔诞辰", "Mahavir Jayanti"],
      ["2025-04-18", "耶稣受难日", "Good Friday"],
      ["2025-05-12", "佛诞", "Buddha Purnima"],
      ["2025-06-07", "宰牲节", "Id-ul-Zuha"],
      ["2025-07-06", "穆哈兰姆节", "Muharram"],
      ["2025-08-15", "独立日", "Independence Day"],
      ["2025-08-16", "黑天诞辰", "Janmashtami"],
      ["2025-09-05", "先知诞辰", "Milad-un-Nabi"],
      ["2025-10-02", "甘地诞辰 / 十胜节", "Gandhi Jayanti / Dussehra"],
      ["2025-10-20", "排灯节", "Diwali"],
      ["2025-11-05", "古鲁那纳克诞辰", "Guru Nanak's Birthday"],
      ["2025-12-25", "圣诞节", "Christmas Day"],
    ],
    2026: [
      ["2026-01-26", "共和国日", "Republic Day"],
      ["2026-03-04", "洒红节", "Holi"],
      ["2026-03-21", "开斋节", "Id-ul-Fitr"],
      ["2026-03-26", "罗摩诞辰", "Ram Navami"],
      ["2026-03-31", "马哈维尔诞辰", "Mahavir Jayanti"],
      ["2026-04-03", "耶稣受难日", "Good Friday"],
      ["2026-05-01", "佛诞", "Buddha Purnima"],
      ["2026-05-27", "宰牲节", "Id-ul-Zuha"],
      ["2026-06-26", "穆哈兰姆节", "Muharram"],
      ["2026-08-15", "独立日", "Independence Day"],
      ["2026-08-26", "先知诞辰", "Milad-un-Nabi"],
      ["2026-09-04", "黑天诞辰", "Janmashtami"],
      ["2026-10-02", "甘地诞辰", "Gandhi Jayanti"],
      ["2026-10-20", "十胜节", "Dussehra"],
      ["2026-11-08", "排灯节", "Diwali"],
      ["2026-11-24", "古鲁那纳克诞辰", "Guru Nanak's Birthday"],
      ["2026-12-25", "圣诞节", "Christmas Day"],
    ],
    2027: [
      ["2027-01-26", "共和国日", "Republic Day"],
      ["2027-03-10", "开斋节", "Id-ul-Fitr"],
      ["2027-03-23", "洒红节", "Holi"],
      ["2027-03-26", "耶稣受难日", "Good Friday"],
      ["2027-04-15", "罗摩诞辰", "Ram Navami"],
      ["2027-04-19", "马哈维尔诞辰", "Mahavir Jayanti"],
      ["2027-05-17", "宰牲节", "Id-ul-Zuha"],
      ["2027-05-20", "佛诞", "Buddha Purnima"],
      ["2027-06-16", "穆哈兰姆节", "Muharram"],
      ["2027-08-15", "独立日 / 先知诞辰", "Independence Day / Milad-un-Nabi"],
      ["2027-08-25", "黑天诞辰", "Janmashtami"],
      ["2027-10-02", "甘地诞辰", "Gandhi Jayanti"],
      ["2027-10-09", "十胜节", "Dussehra"],
      ["2027-10-29", "排灯节", "Diwali"],
      ["2027-11-14", "古鲁那纳克诞辰", "Guru Nanak's Birthday"],
      ["2027-12-25", "圣诞节", "Christmas Day"],
    ],
  };

  function indiaHolidays(year) {
    const map = {};
    const listed = INDIA_GAZETTED[year];
    if (listed) {
      listed.forEach(([key, zh, en]) => {
        const [y, m, d] = key.split("-").map(Number);
        holiday(map, y, m, d, zh, en);
      });
      addIndiaRegional(map, year);
      return map;
    }
    holiday(map, year, 1, 26, "共和国日", "Republic Day");
    const easter = easterSunday(year);
    const goodFriday = addDays(easter.year, easter.month, easter.day, -2);
    holiday(map, goodFriday.year, goodFriday.month, goodFriday.day, "耶稣受难日", "Good Friday");
    holiday(map, year, 8, 15, "独立日", "Independence Day");
    holiday(map, year, 10, 2, "甘地诞辰", "Gandhi Jayanti");
    holiday(map, year, 12, 25, "圣诞节", "Christmas Day");
    addIndiaRegional(map, year);
    return map;
  }

  const INDIA_REGIONAL = {
    2026: [
      ["2026-01-15", "庞格尔节（泰米尔纳德）", "Pongal (Tamil Nadu)"],
      ["2026-01-16", "蒂鲁瓦卢瓦日（泰米尔纳德）", "Thiruvalluvar Day (Tamil Nadu)"],
      ["2026-01-17", "农民节（泰米尔纳德）", "Uzhavar Thirunal (Tamil Nadu)"],
      ["2026-04-14", "泰米尔新年（泰米尔纳德）", "Tamil New Year (Tamil Nadu)"],
      ["2026-01-15", "马卡尔桑克兰蒂（卡纳塔克）", "Makara Sankranti (Karnataka)"],
      ["2026-03-19", "乌加迪（卡纳塔克）", "Ugadi (Karnataka)"],
      ["2026-08-25", "欧南节（喀拉拉）", "Onam (Kerala)"],
      ["2026-08-26", "欧南节（喀拉拉）", "Thiruvonam (Kerala)"],
      ["2026-08-27", "欧南节（喀拉拉）", "Third Onam (Kerala)"],
      ["2026-08-28", "欧南节（喀拉拉）", "Fourth Onam (Kerala)"],
      ["2026-01-14", "马格比呼节（阿萨姆）", "Magh Bihu (Assam)"],
      ["2026-01-15", "马格比呼节（阿萨姆）", "Magh Bihu (Assam)"],
      ["2026-04-14", "博哈格比呼节（阿萨姆）", "Bohag Bihu (Assam)"],
      ["2026-04-15", "博哈格比呼节（阿萨姆）", "Bohag Bihu (Assam)"],
      ["2026-04-16", "博哈格比呼节（阿萨姆）", "Bohag Bihu (Assam)"],
      ["2026-10-18", "卡蒂比呼节 / 杜尔加普迦（阿萨姆）", "Kati Bihu and Durga Puja (Assam)"],
      ["2026-10-19", "杜尔加普迦（阿萨姆、西孟加拉）", "Durga Puja (Assam and West Bengal)"],
      ["2026-10-20", "杜尔加普迦（阿萨姆、西孟加拉）", "Durga Puja (Assam and West Bengal)"],
      ["2026-10-21", "杜尔加普迦（阿萨姆、西孟加拉）", "Durga Puja (Assam and West Bengal)"],
      ["2026-04-15", "孟加拉新年（西孟加拉）", "Bengali New Year (West Bengal)"],
      ["2026-10-15", "杜尔加普迦（西孟加拉）", "Durga Puja (West Bengal)"],
      ["2026-10-16", "杜尔加普迦（西孟加拉）", "Durga Puja (West Bengal)"],
      ["2026-10-17", "杜尔加普迦（西孟加拉）", "Durga Puja (West Bengal)"],
      ["2026-10-22", "杜尔加普迦（西孟加拉）", "Durga Puja (West Bengal)"],
      ["2026-10-23", "杜尔加普迦（西孟加拉）", "Durga Puja (West Bengal)"],
    ],
    2027: [
      ["2027-01-15", "庞格尔节（泰米尔纳德）", "Pongal (Tamil Nadu)"],
      ["2027-01-16", "蒂鲁瓦卢瓦日（泰米尔纳德）", "Thiruvalluvar Day (Tamil Nadu)"],
      ["2027-01-17", "农民节（泰米尔纳德）", "Uzhavar Thirunal (Tamil Nadu)"],
      ["2027-04-14", "泰米尔新年（泰米尔纳德）", "Tamil New Year (Tamil Nadu)"],
      ["2027-09-11", "欧南节（喀拉拉）", "First Onam (Kerala)"],
      ["2027-09-12", "欧南节（喀拉拉）", "Thiruvonam (Kerala)"],
      ["2027-09-13", "欧南节（喀拉拉）", "Third Onam (Kerala)"],
      ["2027-09-14", "欧南节（喀拉拉）", "Fourth Onam (Kerala)"],
    ],
  };

  function addIndiaRegional(map, year) {
    (INDIA_REGIONAL[year] || []).forEach(([key, zh, en]) => {
      const [y, m, d] = key.split("-").map(Number);
      holiday(map, y, m, d, zh, en);
    });
  }

  function japanEquinox(year, spring) {
    const day = spring
      ? Math.floor(20.8431 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4))
      : Math.floor(23.2488 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));
    return { year, month: spring ? 3 : 9, day };
  }

  function japanHolidays(year) {
    const map = {};
    const named = [];
    const addNamed = (date, zh, en) => named.push({ ...date, zh, en });
    addNamed({ year, month: 1, day: 1 }, "元日", "New Year's Day");
    addNamed(nthWeekday(year, 1, 1, 2), "成人日", "Coming of Age Day");
    addNamed({ year, month: 2, day: 11 }, "建国纪念日", "National Foundation Day");
    addNamed({ year, month: 2, day: 23 }, "天皇诞生日", "Emperor's Birthday");
    addNamed(japanEquinox(year, true), "春分日", "Vernal Equinox Day");
    addNamed({ year, month: 4, day: 29 }, "昭和日", "Showa Day");
    addNamed({ year, month: 5, day: 3 }, "宪法纪念日", "Constitution Memorial Day");
    addNamed({ year, month: 5, day: 4 }, "绿之日", "Greenery Day");
    addNamed({ year, month: 5, day: 5 }, "儿童日", "Children's Day");
    addNamed(nthWeekday(year, 7, 1, 3), "海之日", "Marine Day");
    addNamed({ year, month: 8, day: 11 }, "山之日", "Mountain Day");
    addNamed(nthWeekday(year, 9, 1, 3), "敬老日", "Respect for the Aged Day");
    addNamed(japanEquinox(year, false), "秋分日", "Autumnal Equinox Day");
    addNamed(nthWeekday(year, 10, 1, 2), "体育日", "Sports Day");
    addNamed({ year, month: 11, day: 3 }, "文化日", "Culture Day");
    addNamed({ year, month: 11, day: 23 }, "勤劳感谢日", "Labour Thanksgiving Day");
    named.sort((a, b) => ymdKey(a.year, a.month, a.day).localeCompare(ymdKey(b.year, b.month, b.day)));
    const taken = new Set();
    named.forEach((item) => {
      holiday(map, item.year, item.month, item.day, item.zh, item.en);
      taken.add(ymdKey(item.year, item.month, item.day));
    });
    named.forEach((item) => {
      if (weekdayIndex(item.year, item.month, item.day) !== 0) return;
      let cursor = addDays(item.year, item.month, item.day, 1);
      while (taken.has(ymdKey(cursor.year, cursor.month, cursor.day))) cursor = addDays(cursor.year, cursor.month, cursor.day, 1);
      holiday(map, cursor.year, cursor.month, cursor.day, "补假", "Substitute holiday");
      taken.add(ymdKey(cursor.year, cursor.month, cursor.day));
    });
    for (let month = 1; month <= 12; month += 1) {
      const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
      for (let day = 2; day < last; day += 1) {
        const key = ymdKey(year, month, day);
        const prev = ymdKey(year, month, day - 1);
        const next = ymdKey(year, month, day + 1);
        if (!taken.has(key) && taken.has(prev) && taken.has(next)) {
          holiday(map, year, month, day, "国民假日", "Citizens' holiday");
          taken.add(key);
        }
      }
    }
    return map;
  }

  function nextNonSunday(year, month, day, taken) {
    let cursor = { year, month, day };
    while (weekdayIndex(cursor.year, cursor.month, cursor.day) === 0 || taken.has(ymdKey(cursor.year, cursor.month, cursor.day))) {
      cursor = addDays(cursor.year, cursor.month, cursor.day, 1);
    }
    return cursor;
  }

  function hongKongHolidays(year) {
    const map = {};
    const taken = new Set();
    const add = (date, zh, en) => {
      holiday(map, date.year, date.month, date.day, zh, en);
      taken.add(ymdKey(date.year, date.month, date.day));
    };
    const pending = [];
    const queue = (date, zh, en) => pending.push({ date, zh, en });
    queue({ year, month: 1, day: 1 }, "一月一日", "The first day of January");
    const lunarYear = lunarToSolar(year, 1, 1, false);
    const lnyDays = [0, 1, 2].map((delta) => addDays(lunarYear.year, lunarYear.month, lunarYear.day, delta));
    let lnySundayCount = 0;
    lnyDays.forEach((date, index) => {
      if (weekdayIndex(date.year, date.month, date.day) === 0) lnySundayCount += 1;
      else add(date, ["农历年初一", "农历年初二", "农历年初三"][index], ["Lunar New Year's Day", "The second day of Lunar New Year", "The third day of Lunar New Year"][index]);
    });
    let lnyCursor = addDays(lnyDays[2].year, lnyDays[2].month, lnyDays[2].day, 1);
    for (let i = 0; i < lnySundayCount; i += 1) {
      lnyCursor = nextNonSunday(lnyCursor.year, lnyCursor.month, lnyCursor.day, taken);
      add(lnyCursor, "农历新年补假", "Lunar New Year holiday in lieu");
      lnyCursor = addDays(lnyCursor.year, lnyCursor.month, lnyCursor.day, 1);
    }
    const easter = easterSunday(year);
    add(addDays(easter.year, easter.month, easter.day, -2), "耶稣受难节", "Good Friday");
    add(addDays(easter.year, easter.month, easter.day, -1), "耶稣受难节翌日", "The day following Good Friday");
    queue(addDays(easter.year, easter.month, easter.day, 1), "复活节星期一", "Easter Monday");
    queue(qingmingDay(year), "清明节", "Ching Ming Festival");
    queue({ year, month: 5, day: 1 }, "劳动节", "Labour Day");
    queue(lunarToSolar(year, 4, 8, false), "佛诞", "The Birthday of the Buddha");
    queue(lunarToSolar(year, 5, 5, false), "端午节", "Tuen Ng Festival");
    queue({ year, month: 7, day: 1 }, "香港特别行政区成立纪念日", "HKSAR Establishment Day");
    const midAutumn = lunarToSolar(year, 8, 15, false);
    queue(addDays(midAutumn.year, midAutumn.month, midAutumn.day, 1), "中秋节翌日", "The day following the Chinese Mid-Autumn Festival");
    queue({ year, month: 10, day: 1 }, "国庆日", "National Day");
    queue(lunarToSolar(year, 9, 9, false), "重阳节", "Chung Yeung Festival");
    queue({ year, month: 12, day: 25 }, "圣诞节", "Christmas Day");
    pending
      .sort((a, b) => ymdKey(a.date.year, a.date.month, a.date.day).localeCompare(ymdKey(b.date.year, b.date.month, b.date.day)))
      .forEach((item) => {
        const sunday = weekdayIndex(item.date.year, item.date.month, item.date.day) === 0;
        const clash = taken.has(ymdKey(item.date.year, item.date.month, item.date.day));
        if (sunday || clash) add(nextNonSunday(item.date.year, item.date.month, item.date.day, taken), `${item.zh}（补假）`, `${item.en} (in lieu)`);
        else add(item.date, item.zh, item.en);
      });
    add(nextNonSunday(year, 12, 26, taken), "圣诞节后第一个工作日", "The first weekday after Christmas Day");
    return map;
  }

  const SINGAPORE_SPECIAL = {
    2025: [
      ["2025-03-31", "开斋节", "Hari Raya Puasa"],
      ["2025-05-03", "投票日", "Polling Day"],
      ["2025-05-12", "卫塞节", "Vesak Day"],
      ["2025-06-07", "哈芝节", "Hari Raya Haji"],
      ["2025-10-20", "屠妖节", "Deepavali"],
    ],
    2026: [
      ["2026-03-21", "开斋节", "Hari Raya Puasa"],
      ["2026-05-27", "哈芝节", "Hari Raya Haji"],
      ["2026-05-31", "卫塞节", "Vesak Day"],
      ["2026-06-01", "卫塞节补假", "Vesak Day (observed)"],
      ["2026-08-10", "国庆日补假", "National Day (observed)"],
      ["2026-11-08", "屠妖节", "Deepavali"],
      ["2026-11-09", "屠妖节补假", "Deepavali (observed)"],
    ],
    2027: [
      ["2027-03-10", "开斋节", "Hari Raya Puasa"],
      ["2027-05-17", "哈芝节", "Hari Raya Haji"],
      ["2027-05-20", "卫塞节", "Vesak Day"],
      ["2027-10-28", "屠妖节", "Deepavali"],
    ],
  };

  function singaporeHolidays(year) {
    const map = {};
    const addOrMonday = (date, zh, en) => {
      holiday(map, date.year, date.month, date.day, zh, en);
      if (weekdayIndex(date.year, date.month, date.day) === 0) {
        const next = addDays(date.year, date.month, date.day, 1);
        holiday(map, next.year, next.month, next.day, `${zh}补假`, `${en} (observed)`);
      }
    };
    addOrMonday({ year, month: 1, day: 1 }, "元旦", "New Year's Day");
    const cny = lunarToSolar(year, 1, 1, false);
    addOrMonday(cny, "农历新年", "Chinese New Year");
    addOrMonday(addDays(cny.year, cny.month, cny.day, 1), "农历新年", "Chinese New Year");
    const easter = easterSunday(year);
    addOrMonday(addDays(easter.year, easter.month, easter.day, -2), "耶稣受难日", "Good Friday");
    addOrMonday({ year, month: 5, day: 1 }, "劳动节", "Labour Day");
    addOrMonday({ year, month: 8, day: 9 }, "国庆日", "National Day");
    addOrMonday({ year, month: 12, day: 25 }, "圣诞节", "Christmas Day");
    (SINGAPORE_SPECIAL[year] || []).forEach(([key, zh, en]) => {
      const [y, m, d] = key.split("-").map(Number);
      holiday(map, y, m, d, zh, en);
    });
    if (!SINGAPORE_SPECIAL[year]) {
      const vesak = lunarToSolar(year, 4, 15, false);
      if (vesak) addOrMonday(vesak, "卫塞节", "Vesak Day");
    }
    return map;
  }

  const HOLIDAY_BUILDERS = {
    CN: chinaHolidays,
    US: usHolidays,
    UK: ukHolidays,
    IN: indiaHolidays,
    JP: japanHolidays,
    HK: hongKongHolidays,
    SG: singaporeHolidays,
  };

  const holidayCache = {};

  function holidaysFor(regionId, year) {
    const cacheKey = `${regionId}:${year}`;
    if (!holidayCache[cacheKey]) holidayCache[cacheKey] = HOLIDAY_BUILDERS[regionId](year);
    return holidayCache[cacheKey];
  }

  function holidayItems(regionId, year, key) {
    return (holidaysFor(regionId, year)[key] || []).filter((item) => item.kind !== "workday" && item.kind !== "observance");
  }

  function nextHoliday(regionId, local, lang) {
    let cursor = { year: local.year, month: local.month, day: local.day };
    for (let i = 0; i < 400; i += 1) {
      cursor = addDays(cursor.year, cursor.month, cursor.day, 1);
      const key = ymdKey(cursor.year, cursor.month, cursor.day);
      const items = holidayItems(regionId, cursor.year, key);
      if (!items.length) continue;
      const names = items.map((item) => (lang === "zh" ? item.zh : item.en));
      return {
        date: key,
        names,
        label:
          lang === "zh"
            ? `下一个：${names.join("<br>")}<br>${key}`
            : `Next: ${names.join("<br>")}<br>${key}`,
      };
    }
    return null;
  }

  function holidaysOnDate(date, lang) {
    return REGIONS.map((region) => {
      const local = zonedYmd(date, region.zone);
      const items = holidayItems(region.id, local.year, local.key);
      const names = items.map((item) => (lang === "zh" ? item.zh : item.en));
      if (names.length) {
        return {
          id: region.id,
          region: lang === "zh" ? region.zh : region.en,
          date: local.key,
          names,
          kind: "holiday",
          label: names.join("<br>"),
        };
      }
      const upcoming = nextHoliday(region.id, local, lang);
      return {
        id: region.id,
        region: lang === "zh" ? region.zh : region.en,
        date: local.key,
        names: upcoming ? upcoming.names : [],
        nextDate: upcoming ? upcoming.date : "",
        kind: upcoming ? "next" : "none",
        label: upcoming ? upcoming.label : lang === "zh" ? "无" : "None",
      };
    });
  }

  function describeCalendar(date, lang, timeZone) {
    const local = zonedYmd(date, timeZone || CHINA_ZONE);
    const china = zonedYmd(date, CHINA_ZONE);
    const lunar = solarToLunar(china.year, china.month, china.day);
    const sign = westernZodiac(local.month, local.day);
    const solar = describeSolarTerm(date, lang);
    return {
      localDate: local.key,
      chinaDate: china.key,
      lunar,
      lunarText: formatLunar(lunar, lang),
      zodiac: `${sign.emoji} ${lang === "zh" ? sign.zh : sign.en}`,
      solarTerm: solar.label,
      solar,
      holidays: holidaysOnDate(date, lang),
    };
  }

  function shiftInstant(date, seconds, days, timeZone) {
    const zone = timeZone || "UTC";
    const parts = zonedParts(date, zone);
    const shiftedDay = addDays(Number(parts.year), Number(parts.month), Number(parts.day), Number(days) || 0);
    const utcGuess = Date.UTC(
      shiftedDay.year,
      shiftedDay.month - 1,
      shiftedDay.day,
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second)
    );
    const readOffset = (ms) => {
      const zoned = zonedParts(new Date(ms), zone);
      const asUtc = Date.UTC(
        Number(zoned.year),
        Number(zoned.month) - 1,
        Number(zoned.day),
        Number(zoned.hour),
        Number(zoned.minute),
        Number(zoned.second)
      );
      return asUtc - ms;
    };
    let instant = utcGuess - readOffset(utcGuess);
    instant = utcGuess - readOffset(instant);
    return new Date(instant + (Number(seconds) || 0) * 1000);
  }

  return {
    solarToLunar,
    lunarToSolar,
    formatLunar,
    westernZodiac,
    solarTermsForYear,
    describeSolarTerm,
    holidaysOnDate,
    describeCalendar,
    shiftInstant,
    zonedYmd,
    REGIONS,
  };
});
