const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const parseDateTimeParts = (value) => {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      throw createHttpError("Invalid date value.", 400);
    }

    return {
      year: value.getUTCFullYear(),
      month: value.getUTCMonth() + 1,
      day: value.getUTCDate(),
      hour: value.getUTCHours(),
      minute: value.getUTCMinutes(),
      second: value.getUTCSeconds(),
      hasExplicitOffset: true,
    };
  }

  const input = String(value || "").trim();

  if (!input) {
    throw createHttpError("Invalid date value.", 400);
  }

  if (/z$|[+-]\d{2}:\d{2}$/i.test(input)) {
    const parsedDate = new Date(input);

    if (Number.isNaN(parsedDate.getTime())) {
      throw createHttpError("Invalid date value.", 400);
    }

    return {
      year: parsedDate.getUTCFullYear(),
      month: parsedDate.getUTCMonth() + 1,
      day: parsedDate.getUTCDate(),
      hour: parsedDate.getUTCHours(),
      minute: parsedDate.getUTCMinutes(),
      second: parsedDate.getUTCSeconds(),
      hasExplicitOffset: true,
    };
  }

  const match = input.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?$/
  );

  if (!match) {
    throw createHttpError("Date value must be a valid ISO-like string.", 400);
  }

  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4] || 0),
    minute: Number(match[5] || 0),
    second: Number(match[6] || 0),
    hasExplicitOffset: false,
  };
};

const getFormatter = (timeZone) => {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch (error) {
    throw createHttpError(`Unsupported timezone "${timeZone}".`, 400);
  }
};

const getOffsetMilliseconds = (date, timeZone) => {
  const formatter = getFormatter(timeZone);
  const parts = formatter.formatToParts(date);
  const values = {};

  parts.forEach((part) => {
    if (part.type !== "literal") {
      values[part.type] = Number(part.value);
    }
  });

  const zonedTimestamp = Date.UTC(
    values.year,
    values.month - 1,
    values.day,
    values.hour,
    values.minute,
    values.second
  );

  return zonedTimestamp - date.getTime();
};

const convertCompanyTimeToUtc = (value, timeZone) => {
  const parts = parseDateTimeParts(value);

  if (parts.hasExplicitOffset) {
    return new Date(
      Date.UTC(
        parts.year,
        parts.month - 1,
        parts.day,
        parts.hour,
        parts.minute,
        parts.second
      )
    );
  }

  const utcGuess = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );

  const firstOffset = getOffsetMilliseconds(new Date(utcGuess), timeZone);
  let resolvedDate = new Date(utcGuess - firstOffset);
  const secondOffset = getOffsetMilliseconds(resolvedDate, timeZone);

  if (firstOffset !== secondOffset) {
    resolvedDate = new Date(utcGuess - secondOffset);
  }

  return resolvedDate;
};

const addDurationToUtcDate = (date, duration, durationType) => {
  const nextDate = new Date(date.getTime());

  if (durationType === "hours") {
    nextDate.setUTCHours(nextDate.getUTCHours() + duration);
  } else if (durationType === "minutes") {
    nextDate.setUTCMinutes(nextDate.getUTCMinutes() + duration);
  } else {
    nextDate.setUTCSeconds(nextDate.getUTCSeconds() + duration);
  }

  return nextDate;
};

const formatUtcDateTime = (date) => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const hour = String(date.getUTCHours()).padStart(2, "0");
  const minute = String(date.getUTCMinutes()).padStart(2, "0");
  const second = String(date.getUTCSeconds()).padStart(2, "0");

  return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
};

module.exports = {
  convertCompanyTimeToUtc,
  addDurationToUtcDate,
  formatUtcDateTime,
};
