export type RepeatFrequency = "none" | "weekly" | "monthly" | "yearly";
export type EventRsvpStatus = "pending" | "accepted" | "declined";
export type AvailabilityPollStatus =
  | "unset"
  | "available"
  | "unavailable"
  | "tbc";
export type AvailabilityPollPart = "morning" | "afternoon";
export type AvailabilityPollDayResponse = Partial<
  Record<AvailabilityPollPart, AvailabilityPollStatus>
> & {
  note?: string;
};

export type AvailabilityRequest = {
  id: string;
  title: string;
  createdById: string;
  createdByName: string;
  startDate: string;
  endDate: string;
  inviteeIds: string[];
  invitees: string[];
  responses: Record<
    string,
    Record<string, AvailabilityPollDayResponse>
  >;
};

export type PlannedEvent = {
  id: string;
  title: string;
  createdById: string;
  createdByName: string;
  startsAt: number;
  location: string;
  cost: string;
  details: string;
  photoUri: string | null;
  invitees: string[];
  inviteeIds: string[];
  responses: Record<string, EventRsvpStatus>;
  recurrence: RepeatFrequency;
};

export type EventUpdate = {
  id: string;
  authorId: string;
  authorName: string;
  message: string;
  createdAt: number;
};

export type EventChatMessage = {
  id: string;
  authorId: string;
  authorName: string;
  message: string;
  createdAt: number;
};

function daysBetween(first: Date, second: Date) {
  const firstDay = Date.UTC(
    first.getFullYear(),
    first.getMonth(),
    first.getDate()
  );
  const secondDay = Date.UTC(
    second.getFullYear(),
    second.getMonth(),
    second.getDate()
  );
  return Math.round((secondDay - firstDay) / 86_400_000);
}

export function getNextOccurrence(event: PlannedEvent, now: number) {
  const occurrence = new Date(event.startsAt);
  if (occurrence.getTime() >= now) return occurrence.getTime();
  if (event.recurrence === "none") return null;

  const original = new Date(event.startsAt);
  while (occurrence.getTime() < now) {
    if (event.recurrence === "weekly") {
      occurrence.setDate(occurrence.getDate() + 7);
    } else if (event.recurrence === "monthly") {
      const nextMonth = occurrence.getMonth() + 1;
      occurrence.setDate(1);
      occurrence.setMonth(nextMonth);
      const lastDay = new Date(
        occurrence.getFullYear(),
        occurrence.getMonth() + 1,
        0
      ).getDate();
      occurrence.setDate(Math.min(original.getDate(), lastDay));
    } else {
      const nextYear = occurrence.getFullYear() + 1;
      const lastDay = new Date(
        nextYear,
        original.getMonth() + 1,
        0
      ).getDate();
      occurrence.setFullYear(nextYear, original.getMonth(), 1);
      occurrence.setDate(Math.min(original.getDate(), lastDay));
    }
  }

  return occurrence.getTime();
}

export function getOccurrenceOnDate(event: PlannedEvent, date: Date) {
  const original = new Date(event.startsAt);
  const candidate = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    original.getHours(),
    original.getMinutes()
  );

  if (candidate.getTime() < event.startsAt) return null;

  if (event.recurrence === "none") {
    return daysBetween(original, candidate) === 0
      ? candidate.getTime()
      : null;
  }

  if (event.recurrence === "weekly") {
    const difference = daysBetween(original, candidate);
    return difference >= 0 && difference % 7 === 0
      ? candidate.getTime()
      : null;
  }

  if (event.recurrence === "monthly") {
    const monthDifference =
      (candidate.getFullYear() - original.getFullYear()) * 12 +
      candidate.getMonth() -
      original.getMonth();
    const lastDay = new Date(
      candidate.getFullYear(),
      candidate.getMonth() + 1,
      0
    ).getDate();
    const occurrenceDay = Math.min(original.getDate(), lastDay);
    return monthDifference >= 0 && candidate.getDate() === occurrenceDay
      ? candidate.getTime()
      : null;
  }

  const lastDay = new Date(
    candidate.getFullYear(),
    original.getMonth() + 1,
    0
  ).getDate();
  const occurrenceDay = Math.min(original.getDate(), lastDay);
  return (
    candidate.getFullYear() >= original.getFullYear() &&
    candidate.getMonth() === original.getMonth() &&
    candidate.getDate() === occurrenceDay
  )
    ? candidate.getTime()
    : null;
}
