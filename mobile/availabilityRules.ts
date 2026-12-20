import { parseDateKey } from "./calendarUtils";

export type AvailabilityRuleStatus =
  | "available"
  | "unavailable"
  | "tbc";
export type AvailabilityRulePart = "whole-day" | "morning" | "afternoon";
export type AvailabilityRuleFrequency = "weekly" | "monthly";

export type AvailabilityRule = {
  id: string;
  name: string;
  weekdays: number[];
  startDate: string;
  endDate: string | null;
  frequency: AvailabilityRuleFrequency;
  status: AvailabilityRuleStatus;
  part: AvailabilityRulePart;
  note: string;
};

export type AvailabilityRuleDay = {
  morning?: AvailabilityRuleStatus | "unset";
  afternoon?: AvailabilityRuleStatus | "unset";
};

export type AvailabilityRuleCalendar = Record<
  string,
  AvailabilityRuleDay | undefined
>;

const emptyDay = {
  morning: "unset" as const,
  afternoon: "unset" as const,
};

export function getAvailabilityForDate(
  key: string,
  savedAvailability: AvailabilityRuleCalendar,
  rules: AvailabilityRule[]
) {
  const date = parseDateKey(key);
  if (!date) return { ...emptyDay };

  const ruleAvailability: {
    morning: AvailabilityRuleStatus | "unset";
    afternoon: AvailabilityRuleStatus | "unset";
  } = { ...emptyDay };
  for (const rule of rules) {
    const start = parseDateKey(rule.startDate);
    const end = rule.endDate ? parseDateKey(rule.endDate) : null;
    if (
      !start ||
      (rule.endDate && !end) ||
      date < start ||
      (end && date > end) ||
      !rule.weekdays.includes(date.getDay())
    ) {
      continue;
    }

    if (rule.part === "whole-day" || rule.part === "morning") {
      ruleAvailability.morning = rule.status;
    }
    if (rule.part === "whole-day" || rule.part === "afternoon") {
      ruleAvailability.afternoon = rule.status;
    }
  }

  const savedDay = savedAvailability[key];
  return {
    morning:
      savedDay && Object.prototype.hasOwnProperty.call(savedDay, "morning")
        ? savedDay.morning ?? "unset"
        : ruleAvailability.morning,
    afternoon:
      savedDay && Object.prototype.hasOwnProperty.call(savedDay, "afternoon")
        ? savedDay.afternoon ?? "unset"
        : ruleAvailability.afternoon,
  };
}
