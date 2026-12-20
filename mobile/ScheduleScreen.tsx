import { useEffect, useRef, useState } from "react";
import {
  Image,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  useWindowDimensions,
} from "react-native";
import AvailabilityRulesModal from "./AvailabilityRulesModal";
import {
  getAvailabilityForDate,
  type AvailabilityRule,
} from "./availabilityRules";
import { createMonthDays, dateKey, parseDateKey } from "./calendarUtils";
import { getOccurrenceOnDate } from "./eventUtils";
import type {
  AvailabilityPollDayResponse,
  AvailabilityPollPart,
  AvailabilityPollStatus,
  AvailabilityRequest,
  PlannedEvent,
} from "./eventUtils";
import {
  ThemedPressable as Pressable,
  ThemedSafeAreaView as SafeAreaView,
  ThemedText as Text,
  ThemedTextInput as TextInput,
  ThemedView as View,
  useAppTheme,
} from "./Theme";
import ProfileNameLink from "./ProfileNameLink";

export type Availability = "unset" | "available" | "unavailable" | "tbc";
type DayPart = AvailabilityPollPart;
export type DayAvailability = Record<DayPart, Availability>;
export type ScheduleAvailability = Record<string, DayAvailability>;

const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const statusOrder: Availability[] = [
  "unset",
  "available",
  "unavailable",
  "tbc",
];
const statusLabels: Record<Availability, string> = {
  unset: "Not set",
  available: "Available",
  tbc: "TBC",
  unavailable: "Unavailable",
};
const statusColors: Record<Availability, string> = {
  unset: "#CBD5E1",
  available: "#087E79",
  tbc: "#FDE047",
  unavailable: "#D91E18",
};
const sectionColors: Record<Availability, string> = {
  unset: "rgba(255, 255, 255, 0.42)",
  available: "rgba(8, 126, 121, 0.74)",
  tbc: "rgba(253, 226, 71, 0.8)",
  unavailable: "rgba(217, 30, 24, 0.74)",
};

function createFortnightDays(date: Date) {
  const start = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() - date.getDay()
  );
  return Array.from({ length: 14 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return day;
  });
}

function getDateRangeTitle(days: Date[]) {
  const start = days[0];
  const end = days[days.length - 1];
  const startLabel = start.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  const endLabel = end.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

  if (start.getFullYear() !== end.getFullYear()) {
    return `${startLabel}, ${start.getFullYear()} – ${endLabel}, ${end.getFullYear()}`;
  }
  if (start.getMonth() === end.getMonth()) {
    return `${start.toLocaleDateString(undefined, {
      month: "short",
    })} ${start.getDate()}–${end.getDate()}, ${end.getFullYear()}`;
  }
  return `${startLabel} – ${endLabel}, ${end.getFullYear()}`;
}

function CalendarZoomSlider({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const [sliderWidth, setSliderWidth] = useState(220);
  const [preview, setPreview] = useState(value);
  const previewRef = useRef(value);

  useEffect(() => {
    previewRef.current = value;
    setPreview(value);
  }, [value]);

  function updateFromPageX(pageX: number) {
    const sliderRange = Math.max(1, sliderWidth - 20);
    const sliderLeft = (windowWidth - sliderWidth) / 2;
    const progress = (pageX - sliderLeft - 10) / sliderRange;
    const nextValue = 1 - Math.max(0, Math.min(1, progress));
    previewRef.current = nextValue;
    setPreview(nextValue);
    onChange(nextValue);
  }

  function adjustZoom(amount: number) {
    const nextValue = Math.max(0, Math.min(1, value + amount));
    previewRef.current = nextValue;
    setPreview(nextValue);
    onChange(nextValue);
  }

  return (
    <View style={styles.zoomSliderContainer}>
      <Text style={styles.zoomSliderTitle}>
        Calendar zoom · {Math.round((1 - preview) * 100)}%
      </Text>
      <View
        accessibilityRole="adjustable"
        accessibilityLabel="Calendar zoom"
        accessibilityValue={{
          min: 0,
          max: 100,
          now: Math.round((1 - preview) * 100),
          text: `${Math.round((1 - preview) * 100)} percent`,
        }}
        accessibilityActions={[
          { name: "decrement", label: "Zoom out to month" },
          { name: "increment", label: "Zoom in to two weeks" },
        ]}
        onAccessibilityAction={(event) => {
          const adjustment =
            event.nativeEvent.actionName === "increment" ? -0.1 : 0.1;
          adjustZoom(adjustment);
        }}
        onLayout={(event) => setSliderWidth(event.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(event) => updateFromPageX(event.nativeEvent.pageX)}
        onResponderMove={(event) => updateFromPageX(event.nativeEvent.pageX)}
        accessibilityHint="Drag left for the full month and right for two weeks."
        style={styles.zoomSliderTrack}
      >
        <View pointerEvents="none" style={styles.zoomSliderRail} />
        <View
          pointerEvents="none"
          style={[
            styles.zoomSliderThumb,
            { left: (sliderWidth - 20) * (1 - preview) },
          ]}
        />
      </View>
      <View style={styles.zoomSliderLabels}>
        <Text style={styles.zoomSliderLabel}>Month</Text>
        <Text style={styles.zoomSliderLabel}>2 weeks</Text>
      </View>
    </View>
  );
}

type ScheduleScreenProps = {
  onBack: () => void;
  onOpenProfile: (profileId: string, date: string) => void;
  profilePhotos: Record<string, string | null>;
  onOpenEvent: (eventId: string) => void;
  onCreateEventForDate: (date: string) => void;
  onFindDate: (date: string) => void;
  events: PlannedEvent[];
  activeProfileId: string;
  activeProfileName: string;
  availability: ScheduleAvailability;
  availabilityRules: AvailabilityRule[];
  onSaveAvailabilityRule: (rule: AvailabilityRule) => void;
  onDeleteAvailabilityRule: (ruleId: string) => void;
  onAvailabilityChange: (
    update: (current: ScheduleAvailability) => ScheduleAvailability
  ) => void;
  availabilityNotes: Record<string, string>;
  onSaveAvailabilityNote: (date: string, note: string) => void;
  availabilityRequest?: AvailabilityRequest | null;
  initialSelectedDate?: string | null;
  onRespondToAvailabilityRequest?: (
    requestId: string,
    date: string,
    response: AvailabilityPollDayResponse
  ) => void;
};

function getAvailabilityRequestDays(request: AvailabilityRequest) {
  const start = parseDateKey(request.startDate);
  const end = parseDateKey(request.endDate);
  if (!start || !end || end < start) return [];

  const dates: Date[] = [];
  const date = new Date(start);
  while (date <= end) {
    dates.push(new Date(date));
    date.setDate(date.getDate() + 1);
  }
  return dates;
}

export default function ScheduleScreen({
  onBack,
  onOpenProfile,
  profilePhotos,
  onOpenEvent,
  onCreateEventForDate,
  onFindDate,
  events,
  activeProfileId,
  activeProfileName,
  availability,
  availabilityRules,
  onSaveAvailabilityRule,
  onDeleteAvailabilityRule,
  onAvailabilityChange,
  availabilityNotes,
  onSaveAvailabilityNote,
  availabilityRequest = null,
  initialSelectedDate = null,
  onRespondToAvailabilityRequest,
}: ScheduleScreenProps) {
  const { darkMode } = useAppTheme();
  const { width: windowWidth } = useWindowDimensions();
  const initialCalendarDate =
    initialSelectedDate ?? availabilityRequest?.startDate ?? dateKey(new Date());
  const [calendarDate, setCalendarDate] = useState(
    initialCalendarDate
  );
  const [selectedDate, setSelectedDate] = useState(calendarDate);
  const [zoom, setZoom] = useState(0);
  const [wholeDayMode, setWholeDayMode] = useState(true);
  const [rulesModalVisible, setRulesModalVisible] = useState(false);
  const [noteDialogVisible, setNoteDialogVisible] = useState(false);
  const [noteDate, setNoteDate] = useState("");
  const [noteDraft, setNoteDraft] = useState("");
  const [availablePeopleModalVisible, setAvailablePeopleModalVisible] =
    useState(false);
  const pinchStartDistance = useRef<number | null>(null);
  const pinchStartZoom = useRef<number | null>(null);
  const selectedDateValue = new Date(`${selectedDate}T00:00:00`);
  const calendarDateValue = new Date(`${calendarDate}T00:00:00`);
  const isAvailabilityRequestOwner =
    availabilityRequest?.createdById === activeProfileId;
  const selectedAvailablePeople = getAvailablePollPeople(selectedDate);

  function getPollDaySummary(key: string, part: DayPart) {
    const counts: Record<Exclude<AvailabilityPollStatus, "unset">, number> = {
      available: 0,
      tbc: 0,
      unavailable: 0,
    };
    const names: Record<AvailabilityPollStatus, { id: string; name: string }[]> = {
      available: [],
      tbc: [],
      unavailable: [],
      unset: [],
    };
    availabilityRequest?.inviteeIds.forEach((inviteeId, index) => {
      const response =
        availabilityRequest.responses[inviteeId]?.[key]?.[part] ?? "unset";
      names[response].push({
        id: inviteeId,
        name: availabilityRequest.invitees[index] ?? inviteeId,
      });
      if (response !== "unset") counts[response] += 1;
    });
    return {
      counts,
      availableNames: names.available,
      tbcNames: names.tbc,
      unavailableNames: names.unavailable,
      unansweredNames: names.unset,
    };
  }

  function getAvailablePollPeople(key: string) {
    if (!availabilityRequest) return [];
    return availabilityRequest.inviteeIds.flatMap((id, index) => {
      const response = availabilityRequest.responses[id]?.[key];
      const availableParts = (["morning", "afternoon"] as DayPart[]).filter(
        (part) => response?.[part] === "available"
      );
      return availableParts.length
        ? [
            {
              id,
              name: availabilityRequest.invitees[index] ?? id,
              availableParts,
            },
          ]
        : [];
    });
  }

  function renderPollNames(
    label: string,
    people: { id: string; name: string }[],
    emptyMessage: string
  ) {
    return (
      <View style={styles.pollNameRow}>
        <Text style={styles.pollAvailableNames}>{label}: </Text>
        {people.length ? (
          people.map((person, index) => (
            <View
              key={person.id}
              style={styles.pollNameItem}
            >
              <ProfileNameLink
                name={person.name}
                onOpenProfile={(profileId) =>
                  onOpenProfile(profileId, selectedDate)
                }
                profileId={person.id}
                textStyle={styles.pollProfileName}
              />
              {index < people.length - 1 && (
                <Text style={styles.pollAvailableNames}>, </Text>
              )}
            </View>
          ))
        ) : (
          <Text style={styles.pollAvailableNames}>{emptyMessage}</Text>
        )}
      </View>
    );
  }

  function getPollStatusForDate(
    key: string,
    part: DayPart
  ): AvailabilityPollStatus | undefined {
    const response =
      availabilityRequest?.responses[activeProfileId]?.[key]?.[part];
    if (response) return response;

    const scheduleStatus = getAvailabilityForDate(
      key,
      availability,
      availabilityRules
    )[part];
    return scheduleStatus && scheduleStatus !== "unset"
      ? scheduleStatus
      : undefined;
  }

  function getPollNotesForDate(key: string) {
    if (!availabilityRequest) return [];
    return availabilityRequest.inviteeIds.flatMap((inviteeId, index) => {
      const note = availabilityRequest.responses[inviteeId]?.[key]?.note?.trim();
      return note
        ? [
            {
              profileId: inviteeId,
              profileName: availabilityRequest.invitees[index] ?? inviteeId,
              note,
            },
          ]
        : [];
    });
  }

  function openDateNote(key: string) {
    setSelectedDate(key);
    setNoteDate(key);
    setNoteDraft(
      availabilityRequest?.responses[activeProfileId]?.[key]?.note ??
        availabilityNotes[key] ??
        ""
    );
    setNoteDialogVisible(true);
  }

  function saveDateNote() {
    const note = noteDraft.trim();
    onSaveAvailabilityNote(noteDate, note);
    if (availabilityRequest && !isAvailabilityRequestOwner) {
      onRespondToAvailabilityRequest?.(availabilityRequest.id, noteDate, {
        note,
      });
    }
    setNoteDialogVisible(false);
  }

  const calendarWidth = Math.max(260, windowWidth - 24);
  const dayGap = 4 + 4 * zoom;
  const dayWidth = (calendarWidth - dayGap * 6) / 7;
  const dayHeight = availabilityRequest ? 96 : 120 - 32 * zoom;
  const monthDays = createMonthDays(
    new Date(
      calendarDateValue.getFullYear(),
      calendarDateValue.getMonth(),
      1
    )
  );
  const fortnightDays = createFortnightDays(calendarDateValue);
  const fortnightStartIndex = Math.max(
    0,
    monthDays.findIndex((date) => dateKey(date) === dateKey(fortnightDays[0]))
  );
  const weeksFromMonthStart = Math.round(fortnightStartIndex / 7);
  const dayCount = Math.round(14 + 28 * zoom);
  const rangeStart = new Date(monthDays[0]);
  rangeStart.setDate(
    rangeStart.getDate() +
      Math.round(weeksFromMonthStart * (1 - zoom)) * 7
  );
  const days =
    zoom <= 0
      ? fortnightDays
      : zoom >= 1
        ? monthDays
        : Array.from({ length: dayCount }, (_, index) => {
            const date = new Date(rangeStart);
            date.setDate(rangeStart.getDate() + index);
            return date;
          });
  const availabilityRequestDays = availabilityRequest
    ? getAvailabilityRequestDays(availabilityRequest)
    : [];
  const displayedDays = availabilityRequest ? availabilityRequestDays : days;
  const calendarCells: (Date | null)[] = availabilityRequest
    ? [
        ...Array.from(
          { length: availabilityRequestDays[0]?.getDay() ?? 0 },
          () => null
        ),
        ...displayedDays,
      ]
    : displayedDays;
  if (availabilityRequest && calendarCells.length % 7 !== 0) {
    calendarCells.push(
      ...Array.from(
        { length: 7 - (calendarCells.length % 7) },
        () => null
      )
    );
  }
  const todayKey = dateKey(new Date());
  const periodTitle =
    availabilityRequest
      ? getDateRangeTitle(availabilityRequestDays)
      : zoom >= 1
      ? calendarDateValue.toLocaleDateString(undefined, {
          month: "long",
          year: "numeric",
        })
      : getDateRangeTitle(days);

  function movePeriod(amount: number) {
    if (zoom >= 1) {
      const nextDate = dateKey(
        new Date(
          calendarDateValue.getFullYear(),
          calendarDateValue.getMonth() + amount,
          1
        )
      );
      setCalendarDate(nextDate);
      setSelectedDate(nextDate);
      return;
    }

    const selectedIndex = days.findIndex(
      (day) => dateKey(day) === selectedDate
    );
    const calendarIndex = days.findIndex(
      (day) => dateKey(day) === calendarDate
    );
    const currentIndex =
      selectedIndex >= 0 ? selectedIndex : Math.max(0, calendarIndex);
    const nextStart = new Date(days[0]);
    nextStart.setDate(nextStart.getDate() + amount * days.length);
    const nextSelectedDate = new Date(nextStart);
    nextSelectedDate.setDate(nextSelectedDate.getDate() + currentIndex);
    setCalendarDate(dateKey(nextStart));
    setSelectedDate(dateKey(nextSelectedDate));
  }

  function cycleAvailability(key: string, part: DayPart) {
    setSelectedDate(key);
    const currentStatus =
      availabilityRequest && !isAvailabilityRequestOwner
        ? getPollStatusForDate(key, part) ?? "unset"
        : getAvailabilityForDate(key, availability, availabilityRules)[part];
    const nextIndex =
      (statusOrder.indexOf(currentStatus) + 1) % statusOrder.length;
    setAvailabilityStatus(key, part, statusOrder[nextIndex]);
  }

  function setAvailabilityStatus(
    key: string,
    part: DayPart,
    status: Availability
  ) {
    setSelectedDate(key);
    if (availabilityRequest && !isAvailabilityRequestOwner) {
      onRespondToAvailabilityRequest?.(availabilityRequest.id, key, {
        [part]: status,
      });
      return;
    }
    onAvailabilityChange((current) => ({
      ...current,
      [key]: {
        ...(current[key] ?? { morning: "unset", afternoon: "unset" }),
        [part]: status,
      },
    }));
  }

  function setWholeDayAvailability(key: string, status: Availability) {
    setSelectedDate(key);
    if (availabilityRequest && !isAvailabilityRequestOwner) {
      onRespondToAvailabilityRequest?.(availabilityRequest.id, key, {
        morning: status,
        afternoon: status,
      });
      return;
    }
    onAvailabilityChange((current) => ({
      ...current,
      [key]: {
        morning: status,
        afternoon: status,
      },
    }));
  }

  function cycleWholeDayAvailability(key: string) {
    const scheduleStatus = getAvailabilityForDate(
      key,
      availability,
      availabilityRules
    );
    const dayStatus: DayAvailability =
      availabilityRequest && !isAvailabilityRequestOwner
        ? {
            morning:
              getPollStatusForDate(key, "morning") ??
              scheduleStatus.morning,
            afternoon:
              getPollStatusForDate(key, "afternoon") ??
              scheduleStatus.afternoon,
          }
        : scheduleStatus;
    const morningStatus =
      availabilityRequest && !isAvailabilityRequestOwner
        ? getPollStatusForDate(key, "morning") ?? "unset"
        : dayStatus.morning;
    const afternoonStatus =
      availabilityRequest && !isAvailabilityRequestOwner
        ? getPollStatusForDate(key, "afternoon") ?? "unset"
        : dayStatus.afternoon;
    const currentStatus =
      morningStatus === afternoonStatus
        ? morningStatus
        : "unset";
    const nextIndex =
      (statusOrder.indexOf(currentStatus) + 1) % statusOrder.length;
    setWholeDayAvailability(key, statusOrder[nextIndex]);
  }

  function getEventsForDay(date: Date) {
    return events
      .map((event) => ({
        event,
        occurrence: getOccurrenceOnDate(event, date),
      }))
      .filter(
        (item): item is { event: PlannedEvent; occurrence: number } =>
          item.occurrence !== null
      );
  }

  const selectedDateEvents = getEventsForDay(selectedDateValue);

  function handleCalendarTouchStart(event: {
    nativeEvent: { touches: ArrayLike<{ pageX: number; pageY: number }> };
  }) {
    const touches = event.nativeEvent.touches;
    if (touches.length < 2) {
      pinchStartDistance.current = null;
      pinchStartZoom.current = null;
      return;
    }
    const first = touches[0];
    const second = touches[1];
    pinchStartDistance.current = Math.hypot(
      first.pageX - second.pageX,
      first.pageY - second.pageY
    );
    pinchStartZoom.current = zoom;
  }

  function handleCalendarTouchMove(event: {
    nativeEvent: { touches: ArrayLike<{ pageX: number; pageY: number }> };
  }) {
    const touches = event.nativeEvent.touches;
    if (
      touches.length < 2 ||
      pinchStartDistance.current === null ||
      pinchStartZoom.current === null
    ) {
      return;
    }

    const first = touches[0];
    const second = touches[1];
    const distance = Math.hypot(
      first.pageX - second.pageX,
      first.pageY - second.pageY
    );
    const zoomChange = (pinchStartDistance.current - distance) / 180;
    setZoom(Math.max(0, Math.min(1, pinchStartZoom.current + zoomChange)));
  }

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle={darkMode ? "light-content" : "dark-content"} />
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            availabilityRequest ? "Back to events" : "Back to home"
          }
          onPress={onBack}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>
            {availabilityRequest ? "Back to events" : "Back to home"}
          </Text>
        </Pressable>
        <View style={styles.brandPill}>
          <View style={styles.brandDot} />
          <Text style={styles.appName}>Gather</Text>
        </View>
        <Text style={styles.profileContext}>
          Previewing as {activeProfileName}
        </Text>
        <Text style={styles.title}>
          {availabilityRequest ? availabilityRequest.title : "Your schedule"}
        </Text>
        <Text style={styles.subtitle}>
          {availabilityRequest
            ? isAvailabilityRequestOwner
              ? "See which days work best for everyone you asked."
            : `${availabilityRequest.createdByName} asked you to update these dates. Whole-day availability is the default; switch on half-day mode to answer AM and PM separately.`
            : wholeDayMode
              ? "Whole-day mode is on. Tap a date to set the same availability for morning and afternoon."
            : "Half-day mode is on. Tap AM or PM to cycle through Available, Unavailable, and Maybe."}
        </Text>

        <View style={styles.monthNavigation}>
          {!availabilityRequest && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                zoom >= 1 ? "Previous month" : "Previous date range"
              }
              onPress={() => movePeriod(-1)}
              style={styles.arrowButton}
            >
              <Text style={styles.arrowText}>{"<"}</Text>
            </Pressable>
          )}
          <Text accessibilityLiveRegion="polite" style={styles.monthTitle}>
            {periodTitle}
          </Text>
          {!availabilityRequest && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                zoom >= 1 ? "Next month" : "Next date range"
              }
              onPress={() => movePeriod(1)}
              style={styles.arrowButton}
            >
              <Text style={styles.arrowText}>{">"}</Text>
            </Pressable>
          )}
        </View>

        {!availabilityRequest && (
          <CalendarZoomSlider value={zoom} onChange={setZoom} />
        )}

        {(!availabilityRequest || !isAvailabilityRequestOwner) && (
          <View style={styles.wholeDayToggle}>
            <View style={styles.wholeDayToggleCopy}>
              <Text style={styles.wholeDayToggleTitle}>
                Half-day mode
              </Text>
              <Text style={styles.wholeDayToggleDescription}>
                Turn on to set AM and PM separately.
              </Text>
            </View>
            <Switch
              accessibilityLabel="Half-day availability mode"
              value={!wholeDayMode}
              onValueChange={(enabled) => setWholeDayMode(!enabled)}
              trackColor={{
                false: darkMode ? "#425862" : "#CBD5E1",
                true: darkMode ? "#64D9CD" : "#087E79",
              }}
              thumbColor={darkMode ? "#FFFFFF" : "#F8FAFC"}
            />
          </View>
        )}

        {!availabilityRequest && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Manage recurring schedules, ${availabilityRules.length} saved`}
            onPress={() => setRulesModalVisible(true)}
            style={styles.rulesButton}
          >
            <Text style={styles.rulesButtonIcon}>↻</Text>
            <Text style={styles.rulesButtonText}>
              Recurring schedules ({availabilityRules.length})
            </Text>
          </Pressable>
        )}

        <View
          accessibilityLabel={
            availabilityRequest
              ? `Availability calendar for ${availabilityRequest.title}, showing only requested dates.`
              : `${
                  zoom >= 1
                    ? "Monthly"
                    : `${Math.round(zoom * 100)} percent zoom`
                } calendar. ${
                  wholeDayMode
                    ? "Tap a date to change morning and afternoon together."
                    : "Each date has separate morning and afternoon availability."
                }`
          }
          onTouchStart={
            availabilityRequest ? undefined : handleCalendarTouchStart
          }
          onTouchMove={
            availabilityRequest ? undefined : handleCalendarTouchMove
          }
          onTouchEnd={
            availabilityRequest
              ? undefined
              : () => {
                  pinchStartDistance.current = null;
                  pinchStartZoom.current = null;
                }
          }
        >
          <View style={{ width: calendarWidth, alignSelf: "center" }}>
            <View
              style={[
                styles.weekHeader,
                { width: calendarWidth, columnGap: dayGap },
              ]}
            >
              {weekDays.map((day) => (
                <Text key={day} style={[styles.weekDay, { width: dayWidth }]}>
                  {day}
                </Text>
              ))}
            </View>
            <View
              style={[
                styles.calendarGrid,
                {
                  width: calendarWidth,
                  columnGap: dayGap,
                  rowGap: dayGap,
                },
              ]}
            >
              {calendarCells.map((date, index) => {
                if (!date) {
                  return (
                    <View
                      key={`empty-${index}`}
                      style={[
                        styles.dayCell,
                        styles.emptyDayCell,
                        { width: dayWidth, height: dayHeight },
                      ]}
                    />
                  );
                }

                const key = dateKey(date);
                const dayStatus = getAvailabilityForDate(
                  key,
                  availability,
                  availabilityRules
                );
                const wholeDayStatus =
                  dayStatus.morning === dayStatus.afternoon
                    ? dayStatus.morning
                    : "tbc";
                const isMixedAvailability =
                  dayStatus.morning !== dayStatus.afternoon;
                const isCurrentMonth =
                  zoom < 1 ||
                  date.getMonth() === calendarDateValue.getMonth();
                const isToday = key === todayKey;
                const dayEvents = getEventsForDay(date);
                const hasInvitations = !availabilityRequest && dayEvents.some(
                  ({ event }) => event.invitees.length > 0
                );
                const photoEvent = dayEvents.find(
                  (item) => !availabilityRequest && item.event.photoUri
                );
                const hasAvailabilityNote =
                  availabilityRequest && isAvailabilityRequestOwner
                    ? getPollNotesForDate(key).length > 0
                    : Boolean(
                        availabilityRequest?.responses[activeProfileId]?.[
                          key
                        ]?.note?.trim() || availabilityNotes[key]?.trim()
                      );
                const pollSummaryByPart = isAvailabilityRequestOwner
                  ? {
                      morning: getPollDaySummary(key, "morning"),
                      afternoon: getPollDaySummary(key, "afternoon"),
                    }
                  : null;
                const availablePollPeople =
                  availabilityRequest && isAvailabilityRequestOwner
                    ? getAvailablePollPeople(key)
                    : [];
                const morningEvents = dayEvents.filter(
                  (item) => new Date(item.occurrence).getHours() < 12
                );
                const afternoonEvents = dayEvents.filter(
                  (item) => new Date(item.occurrence).getHours() >= 12
                );

                return (
                  <View
                    key={key}
                    style={[
                      styles.dayCell,
                      { width: dayWidth, height: dayHeight },
                      !isCurrentMonth && styles.outsideMonth,
                      isToday && styles.todayCell,
                      selectedDate === key && styles.selectedDayCell,
                    ]}
                  >
                    {!availabilityRequest && photoEvent && (
                      <Image
                        source={{
                          uri: photoEvent.event.photoUri ?? undefined,
                        }}
                        resizeMode="cover"
                        style={styles.dayEventPhoto}
                      />
                    )}
                    <View
                      pointerEvents="none"
                      style={styles.dayNumberBadge}
                    >
                      <Text
                        style={[
                          styles.dayNumber,
                          !isCurrentMonth && styles.outsideMonthText,
                          isToday && styles.todayText,
                        ]}
                      >
                        {date.getDate()}
                      </Text>
                    </View>
                    {!availabilityRequest && hasInvitations && (
                      <View
                        accessibilityLabel="Event invitation on this date"
                        pointerEvents="none"
                        style={styles.invitationBadge}
                      >
                        <Text style={styles.invitationBadgeText}>✉</Text>
                      </View>
                    )}
                    {hasAvailabilityNote && (
                      <View
                        accessibilityLabel="Availability note saved"
                        pointerEvents="none"
                        style={styles.noteBadge}
                      >
                        <Text style={styles.noteBadgeText}>✎</Text>
                      </View>
                    )}
                    {availablePollPeople.length > 0 && (
                      <View
                        accessibilityLabel={`${availablePollPeople.length} invitees available on this date`}
                        pointerEvents="none"
                        style={styles.pollAvatarStack}
                      >
                        {availablePollPeople.slice(0, 3).map((person, index) => (
                          profilePhotos[person.id] ? (
                            <Image
                              key={person.id}
                              accessibilityLabel={`${person.name} is available`}
                              source={{ uri: profilePhotos[person.id] ?? undefined }}
                              style={[
                                styles.pollAvatar,
                                { marginLeft: index === 0 ? 0 : -11 },
                              ]}
                            />
                          ) : (
                            <View
                              key={person.id}
                              style={[
                                styles.pollAvatar,
                                styles.pollAvatarFallback,
                                { marginLeft: index === 0 ? 0 : -11 },
                              ]}
                            >
                              <Text style={styles.pollAvatarInitials}>
                                {person.name
                                  .split(/\s+/)
                                  .slice(0, 2)
                                  .map((part) => part[0]?.toUpperCase() ?? "")
                                  .join("")}
                              </Text>
                            </View>
                          )
                        ))}
                        {availablePollPeople.length > 3 && (
                          <View style={styles.pollAvatarOverflow}>
                            <Text style={styles.pollAvatarOverflowText}>
                              +
                            </Text>
                          </View>
                        )}
                      </View>
                    )}
                    <View
                      style={[
                        styles.daySections,
                        availabilityRequest &&
                          isAvailabilityRequestOwner &&
                          availablePollPeople.length > 0 &&
                          styles.pollOwnerSections,
                      ]}
                    >
                      {availabilityRequest && isAvailabilityRequestOwner ? (
                        (["afternoon", "morning"] as DayPart[]).map(
                          (part) => {
                            const summary = pollSummaryByPart?.[part];
                            const aggregateStatus: Availability =
                              summary && summary.counts.available > 0
                                ? "available"
                                : summary && summary.counts.tbc > 0
                                  ? "tbc"
                                  : summary &&
                                      summary.counts.unavailable > 0
                                    ? "unavailable"
                                    : "unset";
                            return (
                              <Pressable
                                key={part}
                                accessibilityRole="button"
                                accessibilityLabel={`${date.toLocaleDateString()}, ${part}: ${summary?.counts.available ?? 0} invitees available. Tap to see everyone’s responses; long press to view notes.`}
                                onPress={() => {
                                  setSelectedDate(key);
                                  setAvailablePeopleModalVisible(true);
                                }}
                                onLongPress={() => openDateNote(key)}
                                style={[
                                  styles.pollSummarySection,
                                  part === "afternoon" &&
                                    styles.afternoonPart,
                                  {
                                    backgroundColor:
                                      sectionColors[aggregateStatus],
                                  },
                                  styles.pollSummaryPressable,
                                ]}
                              >
                                <Text style={styles.pollSummaryLabel}>
                                  {part === "morning" ? "AM" : "PM"}
                                </Text>
                                <Text
                                  adjustsFontSizeToFit
                                  numberOfLines={1}
                                  style={styles.pollSummaryCount}
                                >
                                  {summary?.counts.available ?? 0}/
                                  {availabilityRequest.inviteeIds.length}
                                </Text>
                              </Pressable>
                            );
                          }
                        )
                      ) : wholeDayMode ? (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`${date.toLocaleDateString(
                              undefined,
                              {
                                weekday: "long",
                                month: "long",
                                day: "numeric",
                                year: "numeric",
                              }
                            )}, whole day: ${
                              isMixedAvailability
                                ? "Mixed availability"
                                : statusLabels[wholeDayStatus]
                            }`}
                            accessibilityHint="Tap to set the same availability for morning and afternoon. Long press to select this date without changing availability. Use the note control below to add or view a note."
                            accessibilityActions={[
                              { name: "available", label: "Set available" },
                              {
                                name: "unavailable",
                                label: "Set unavailable",
                              },
                              { name: "tbc", label: "Set TBC" },
                              { name: "clear", label: "Clear availability" },
                            ]}
                            onAccessibilityAction={(event) => {
                              const actionStatuses: Record<
                                string,
                                Availability
                              > = {
                                available: "available",
                                unavailable: "unavailable",
                                tbc: "tbc",
                                clear: "unset",
                              };
                              const nextStatus =
                                actionStatuses[event.nativeEvent.actionName];
                              if (nextStatus) {
                                setWholeDayAvailability(key, nextStatus);
                              }
                            }}
                            onLongPress={() => setSelectedDate(key)}
                            onPress={() => cycleWholeDayAvailability(key)}
                            style={({ pressed }) => [
                              styles.dayPart,
                              styles.wholeDayPart,
                              {
                                backgroundColor:
                                  sectionColors[wholeDayStatus],
                              },
                              pressed && styles.dayPressed,
                            ]}
                          >
                            <Text
                              numberOfLines={1}
                              adjustsFontSizeToFit
                              style={[
                                styles.wholeDayStatusLabel,
                                wholeDayStatus !== "tbc" &&
                                  wholeDayStatus !== "unset" &&
                                  styles.dayPartActiveText,
                              ]}
                            >
                              {isMixedAvailability
                                ? "Mixed"
                                : wholeDayStatus === "unset"
                                  ? "Tap"
                                  : wholeDayStatus === "available"
                                    ? "Free"
                                    : wholeDayStatus === "unavailable"
                                      ? "Busy"
                                      : statusLabels[wholeDayStatus]}
                            </Text>
                            {dayEvents.length > 0 && !photoEvent && (
                              <View style={styles.eventDot} />
                            )}
                          </Pressable>
                      ) : (
                        (["afternoon", "morning"] as DayPart[]).map(
                          (part) => {
                            const status = dayStatus[part];
                            const partEvents =
                              part === "morning"
                                ? morningEvents
                                : afternoonEvents;
                            const partLabel =
                              part === "morning" ? "AM" : "PM";

                            return (
                              <Pressable
                                key={part}
                                accessibilityRole="button"
                                accessibilityLabel={`${date.toLocaleDateString(
                                  undefined,
                                  {
                                    weekday: "long",
                                    month: "long",
                                    day: "numeric",
                                    year: "numeric",
                                  }
                                )}, ${part}: ${statusLabels[status]}`}
                                accessibilityHint="Tap to cycle availability. Long press to select this date without changing availability. Use the note control below to add or view a note."
                                accessibilityActions={[
                                  {
                                    name: "available",
                                    label: "Set available",
                                  },
                                  {
                                    name: "unavailable",
                                    label: "Set unavailable",
                                  },
                                  { name: "tbc", label: "Set TBC" },
                                  {
                                    name: "clear",
                                    label: "Clear availability",
                                  },
                                ]}
                                onAccessibilityAction={(event) => {
                                  const actionStatuses: Record<
                                    string,
                                    Availability
                                  > = {
                                    available: "available",
                                    unavailable: "unavailable",
                                    tbc: "tbc",
                                    clear: "unset",
                                  };
                                  const nextStatus =
                                    actionStatuses[
                                      event.nativeEvent.actionName
                                    ];
                                  if (nextStatus) {
                                    setAvailabilityStatus(
                                      key,
                                      part,
                                      nextStatus
                                    );
                                  }
                                }}
                                onLongPress={() => setSelectedDate(key)}
                                onPress={() => cycleAvailability(key, part)}
                                style={({ pressed }) => [
                                  styles.dayPart,
                                  part === "afternoon" &&
                                    styles.afternoonPart,
                                  { backgroundColor: sectionColors[status] },
                                  pressed && styles.dayPressed,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.dayPartLabel,
                                    status !== "unset" &&
                                      (status === "tbc"
                                        ? styles.tbcText
                                        : styles.dayPartActiveText),
                                  ]}
                                >
                                  {partLabel}
                                </Text>
                                {partEvents.length > 0 && !photoEvent && (
                                  <View
                                    style={[
                                      styles.eventDot,
                                      status !== "unset" &&
                                        status !== "tbc" &&
                                        styles.eventDotOnColor,
                                    ]}
                                  />
                                )}
                              </Pressable>
                            );
                          }
                        )
                      )}
                    </View>
                    {availabilityRequest && isAvailabilityRequestOwner && (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`View available people for ${date.toLocaleDateString()}`}
                        accessibilityHint="Opens the available invitees for this date. Long press to view availability notes."
                        onPress={() => {
                          setSelectedDate(key);
                          setAvailablePeopleModalVisible(true);
                        }}
                        onLongPress={() => openDateNote(key)}
                        style={styles.pollAvatarHitTarget}
                      />
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        </View>
        <View accessibilityLabel="Availability key" style={styles.legend}>
          {(
            ["unset", "available", "unavailable", "tbc"] as Availability[]
          ).map((status) => (
            <View key={status} style={styles.legendItem}>
              <View
                style={[
                  styles.legendDot,
                  { backgroundColor: statusColors[status] },
                ]}
              />
              <Text style={styles.legendText}>{statusLabels[status]}</Text>
            </View>
          ))}
        </View>
        <View style={styles.selectedDateCard}>
          <Text style={styles.selectedDateTitle}>
            {selectedDateValue.toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </Text>
          {!availabilityRequest && (
            <View style={styles.availabilityNoteRow}>
              <View style={styles.availabilityNoteCopy}>
                <Text style={styles.availabilityNoteLabel}>
                  Availability note
                </Text>
                <Text style={styles.availabilityNoteText}>
                  {availabilityNotes[selectedDate]?.trim() ||
                    "No note added."}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add or edit availability note"
                onPress={() => openDateNote(selectedDate)}
                style={styles.noteActionButton}
              >
                <Text style={styles.noteActionText}>
                  {availabilityNotes[selectedDate]?.trim() ? "Edit" : "Add"}
                </Text>
              </Pressable>
            </View>
          )}
          {!availabilityRequest && (
            <View style={styles.scheduleQuickActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Create an event on ${selectedDateValue.toLocaleDateString()}`}
                onPress={() => onCreateEventForDate(selectedDate)}
                style={({ pressed }) => [
                  styles.scheduleQuickAction,
                  pressed && styles.quickActionPressed,
                ]}
              >
                <Text style={styles.createQuickActionText}>
                  ＋ Create event
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Find a date for an event"
                onPress={() => onFindDate(selectedDate)}
                style={({ pressed }) => [
                  styles.scheduleQuickAction,
                  styles.findQuickAction,
                  pressed && styles.quickActionPressed,
                ]}
              >
                <Text style={styles.findQuickActionText}>◷ Find a date</Text>
              </Pressable>
            </View>
          )}
          {availabilityRequest ? (
            isAvailabilityRequestOwner ? (
              <View style={styles.pollDetailSummary}>
                {(["morning", "afternoon"] as DayPart[]).map((part) => {
                  const summary = getPollDaySummary(selectedDate, part);
                  return (
                    <View key={part} style={styles.pollDetailPart}>
                      <Text style={styles.noEventsText}>
                        {part === "morning" ? "Morning" : "Afternoon"}:{" "}
                        {summary.counts.available} available ·{" "}
                        {summary.counts.tbc} maybe ·{" "}
                        {summary.counts.unavailable} unavailable
                      </Text>
                      {renderPollNames(
                        "Available",
                        summary.availableNames,
                        "no one"
                      )}
                      {renderPollNames("Maybe", summary.tbcNames, "no one")}
                      {renderPollNames(
                        "Unavailable",
                        summary.unavailableNames,
                        "no one"
                      )}
                      {renderPollNames(
                        "Not responded",
                        summary.unansweredNames,
                        "Everyone responded"
                      )}
                    </View>
                  );
                })}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Create an event on ${selectedDateValue.toLocaleDateString()}`}
                  onPress={() => onCreateEventForDate(selectedDate)}
                  style={styles.createPollEventButton}
                >
                  <Text style={styles.createPollEventButtonText}>
                    ＋ Create event on this day
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.pollResponseEditor}>
                <Text style={styles.noEventsText}>
                  {wholeDayMode
                    ? "Tap a date to cycle availability for morning and afternoon together."
                    : "Tap AM or PM on a date to cycle availability for that part."}
                </Text>
                <Text style={styles.noEventsText}>
                  Morning:{" "}
                  {statusLabels[
                    getAvailabilityForDate(
                      selectedDate,
                      availability,
                      availabilityRules
                    ).morning
                  ]}{" "}
                  · Afternoon:{" "}
                  {statusLabels[
                    getAvailabilityForDate(
                      selectedDate,
                      availability,
                      availabilityRules
                    ).afternoon
                  ]}
                </Text>
                <Text style={styles.pollAvailableNames}>
                  Each tap saves your response and updates your schedule.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Add or edit a note for the sender"
                  onPress={() => openDateNote(selectedDate)}
                  style={styles.noteActionButton}
                >
                  <Text style={styles.noteActionText}>
                    {availabilityRequest.responses[activeProfileId]?.[
                      selectedDate
                    ]?.note?.trim()
                      ? "Edit note for sender"
                      : "Add note for sender"}
                  </Text>
                </Pressable>
              </View>
            )
          ) : selectedDateEvents.length ? (
            <View style={styles.selectedEventList}>
              {selectedDateEvents.map(({ event, occurrence }) => (
                <Pressable
                  key={event.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Open details for ${event.title}`}
                  accessibilityHint="Opens the event details, host updates, and group chat."
                  onPress={() => onOpenEvent(event.id)}
                  style={({ pressed }) => [
                    styles.selectedEvent,
                    pressed && styles.selectedEventPressed,
                  ]}
                >
                  {event.photoUri ? (
                    <Image
                      accessibilityLabel={`${event.title} event photo`}
                      source={{ uri: event.photoUri }}
                      resizeMode="cover"
                      style={styles.selectedEventPhoto}
                    />
                  ) : (
                    <View style={styles.selectedEventPhotoPlaceholder}>
                      <Text style={styles.selectedEventPhotoPlaceholderText}>
                        ★
                      </Text>
                    </View>
                  )}
                  <View style={styles.selectedEventInfo}>
                    <Text style={styles.selectedEventName}>{event.title}</Text>
                    <Text style={styles.selectedEventTime}>
                      {new Date(occurrence).toLocaleTimeString(undefined, {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                      {new Date(occurrence).getHours() < 12
                        ? " · Morning"
                        : " · Afternoon"}
                    </Text>
                    {!!event.location && (
                      <Text style={styles.selectedEventDetail}>
                        {event.location}
                      </Text>
                    )}
                    {!!event.details && (
                      <Text style={styles.selectedEventDetail}>
                        {event.details}
                      </Text>
                    )}
                    {!!event.cost && (
                      <Text style={styles.selectedEventDetail}>
                        Estimated cost: {event.cost}
                      </Text>
                    )}
                    {!!event.invitees.length && (
                      <Text style={styles.selectedEventDetail}>
                        Invited: {event.invitees.join(", ")}
                      </Text>
                    )}
                    <Text style={styles.myEventBadge}>
                      {event.createdById === activeProfileId
                        ? event.invitees.length > 0
                          ? "INVITES SENT"
                          : "MY EVENT"
                        : event.responses[activeProfileId] === "accepted"
                          ? "GOING"
                          : "INVITED"}
                    </Text>
                    <Text style={styles.selectedEventLink}>
                      View event details →
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          ) : (
            <Text style={styles.noEventsText}>
              No events on this date. Events you create or are invited to will
              appear here.
            </Text>
          )}
        </View>
        <Text style={styles.note}>
          {availabilityRequest
            ? isAvailabilityRequestOwner
              ? "Green days have at least one available response. Select a day to see who is available."
              : "Only the requested dates are shown. Each tap saves your response and updates your regular schedule."
            : wholeDayMode
              ? "Whole-day mode updates both morning and afternoon together. Tap a date to cycle Available, Unavailable, TBC, and Not set; long press to select it without changing availability. Use the note control below to add or view a note."
              : "Each date has separate morning and afternoon sections. Tap a section to cycle Available, Unavailable, TBC, and Not set. Long press a date to select it without changing availability. Use the note control below to add or view its note. Event previews open the full event details when tapped. The full week stays visible at every zoom level. Pinch or drag the slider to expand from two weeks to the full month; the calendar follows the slider as it moves. Availability is not saved yet."}
        </Text>
      </ScrollView>
      <AvailabilityRulesModal
        visible={rulesModalVisible}
        rules={availabilityRules}
        onClose={() => setRulesModalVisible(false)}
        onSave={onSaveAvailabilityRule}
        onDelete={onDeleteAvailabilityRule}
      />
      <Modal
        animationType="fade"
        onRequestClose={() => setNoteDialogVisible(false)}
        transparent
        visible={noteDialogVisible}
      >
        <View style={styles.noteModalRoot}>
          <Pressable
            accessibilityLabel="Close availability notes"
            accessibilityRole="button"
            onPress={() => setNoteDialogVisible(false)}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.noteModalCard}>
            <Text style={styles.noteModalTitle}>
              {availabilityRequest && isAvailabilityRequestOwner
                ? "Availability notes"
                : noteDraft.trim()
                  ? "Edit availability note"
                  : "Add availability note"}
            </Text>
            <Text style={styles.noteModalDate}>
              {new Date(`${noteDate}T00:00:00`).toLocaleDateString(undefined, {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </Text>
            {availabilityRequest && isAvailabilityRequestOwner ? (
              getPollNotesForDate(noteDate).length ? (
                <View style={styles.pollNotesList}>
                  {getPollNotesForDate(noteDate).map(
                    ({ profileId, profileName, note }) => (
                      <View key={profileId} style={styles.pollNoteItem}>
                        <ProfileNameLink
                          name={profileName}
                          onOpenProfile={(id) => onOpenProfile(id, noteDate)}
                          profileId={profileId}
                          textStyle={styles.pollNoteAuthor}
                        />
                        <Text style={styles.pollNoteText}>{note}</Text>
                      </View>
                    )
                  )}
                </View>
              ) : (
                <Text style={styles.noteModalEmpty}>
                  No one has added a note for this date.
                </Text>
              )
            ) : (
              <TextInput
                accessibilityLabel="Availability note"
                multiline
                onChangeText={setNoteDraft}
                placeholder="Add a note about your availability"
                placeholderTextColor="#84939F"
                style={styles.noteModalInput}
                textAlignVertical="top"
                value={noteDraft}
              />
            )}
            <View style={styles.noteModalActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setNoteDialogVisible(false)}
                style={styles.noteModalCloseButton}
              >
                <Text style={styles.noteModalCloseText}>
                  {availabilityRequest && isAvailabilityRequestOwner
                    ? "Close"
                    : "Cancel"}
                </Text>
              </Pressable>
              {!(availabilityRequest && isAvailabilityRequestOwner) && (
                <Pressable
                  accessibilityRole="button"
                  onPress={saveDateNote}
                  style={styles.noteModalSaveButton}
                >
                  <Text style={styles.noteModalSaveText}>Save note</Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      </Modal>
      <Modal
        animationType="fade"
        onRequestClose={() => setAvailablePeopleModalVisible(false)}
        transparent
        visible={
          availablePeopleModalVisible &&
          Boolean(availabilityRequest && isAvailabilityRequestOwner)
        }
      >
        <View style={styles.availablePeopleModalRoot}>
          <Pressable
            accessibilityLabel="Close available people"
            accessibilityRole="button"
            onPress={() => setAvailablePeopleModalVisible(false)}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.availablePeopleCard}>
            <Text style={styles.availablePeopleTitle}>
              Available people
            </Text>
            <Text style={styles.availablePeopleDate}>
              {selectedDateValue.toLocaleDateString(undefined, {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </Text>
            {selectedAvailablePeople.length ? (
              <ScrollView
                contentContainerStyle={styles.availablePeopleList}
                keyboardShouldPersistTaps="handled"
                style={styles.availablePeopleScroll}
              >
                {selectedAvailablePeople.map((person) => {
                  const availableLabel =
                    person.availableParts.length === 2
                      ? "Morning and afternoon"
                      : person.availableParts[0] === "morning"
                        ? "Morning"
                        : "Afternoon";
                  const photo = profilePhotos[person.id];
                  return (
                    <View key={person.id} style={styles.availablePersonRow}>
                      <Pressable
                        accessibilityLabel={`View ${person.name}'s profile`}
                        accessibilityRole="button"
                        onPress={() =>
                          onOpenProfile(person.id, selectedDate)
                        }
                        style={styles.availablePersonAvatarButton}
                      >
                        {photo ? (
                          <Image
                            accessibilityLabel={`${person.name}'s profile picture`}
                            source={{ uri: photo }}
                            style={styles.availablePersonAvatar}
                          />
                        ) : (
                          <View
                            style={[
                              styles.availablePersonAvatar,
                              styles.availablePersonAvatarFallback,
                            ]}
                          >
                            <Text style={styles.availablePersonInitials}>
                              {person.name
                                .split(/\s+/)
                                .slice(0, 2)
                                .map((part) => part[0]?.toUpperCase() ?? "")
                                .join("")}
                            </Text>
                          </View>
                        )}
                      </Pressable>
                      <View style={styles.availablePersonCopy}>
                        <ProfileNameLink
                          name={person.name}
                          onOpenProfile={(id) =>
                            onOpenProfile(id, selectedDate)
                          }
                          profileId={person.id}
                          textStyle={styles.availablePersonName}
                        />
                        <Text style={styles.availablePersonHours}>
                          {availableLabel}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            ) : (
              <Text style={styles.availablePeopleEmpty}>
                No invitees have marked themselves available for this date.
              </Text>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={() => setAvailablePeopleModalVisible(false)}
              style={styles.availablePeopleCloseButton}
            >
              <Text style={styles.availablePeopleCloseText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#83E0D6",
  },
  content: {
    padding: 20,
    paddingBottom: 32,
  },
  backButton: {
    alignSelf: "flex-start",
    minHeight: 40,
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#087E79",
    borderRadius: 20,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  backButtonText: {
    color: "#087E79",
    fontSize: 13,
    fontWeight: "700",
  },
  brandPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#D5F7F0",
    borderRadius: 24,
    paddingHorizontal: 13,
    paddingVertical: 8,
    marginBottom: 16,
  },
  brandDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#16B8AA",
  },
  appName: {
    color: "#087E79",
    fontSize: 15,
    fontWeight: "700",
  },
  profileContext: {
    color: "#5B7184",
    fontSize: 12,
    fontWeight: "700",
    marginTop: -7,
    marginBottom: 8,
  },
  title: {
    color: "#263D52",
    fontSize: 28,
    fontWeight: "700",
  },
  subtitle: {
    color: "#355965",
    fontSize: 15,
    lineHeight: 22,
    marginTop: 6,
    marginBottom: 18,
  },
  monthNavigation: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(255, 255, 255, 0.82)",
    borderRadius: 19,
    borderWidth: 1,
    borderColor: "rgba(31, 41, 55, 0.16)",
    paddingHorizontal: 6,
    marginBottom: 4,
  },
  arrowButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 24,
    backgroundColor: "rgba(8, 126, 121, 0.12)",
  },
  arrowText: {
    color: "#087E79",
    fontSize: 22,
    fontWeight: "700",
  },
  monthTitle: {
    flex: 1,
    color: "#263D52",
    fontSize: 17,
    fontWeight: "700",
    textAlign: "center",
  },
  wholeDayToggle: {
    minHeight: 66,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.82)",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(31, 41, 55, 0.16)",
    paddingHorizontal: 13,
    paddingVertical: 8,
    marginBottom: 12,
  },
  wholeDayToggleCopy: {
    flex: 1,
    paddingRight: 8,
  },
  wholeDayToggleTitle: {
    color: "#263D52",
    fontSize: 14,
    fontWeight: "800",
  },
  wholeDayToggleDescription: {
    color: "#5B7184",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  rulesButton: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
    backgroundColor: "rgba(255, 255, 255, 0.82)",
    borderWidth: 1,
    borderColor: "rgba(31, 41, 55, 0.16)",
    borderRadius: 22,
    paddingHorizontal: 13,
    marginBottom: 12,
  },
  rulesButtonIcon: {
    color: "#087E79",
    fontSize: 17,
    fontWeight: "900",
  },
  rulesButtonText: {
    color: "#087E79",
    fontSize: 12,
    fontWeight: "800",
  },
  weekHeader: {
    flexDirection: "row",
    marginBottom: 8,
  },
  weekDay: {
    color: "#5B7184",
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
    paddingVertical: 8,
  },
  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
  },
  dayCell: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#1F2937",
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    padding: 0,
    overflow: "hidden",
    position: "relative",
  },
  emptyDayCell: {
    borderColor: "transparent",
    backgroundColor: "transparent",
  },
  dayEventPhoto: {
    ...StyleSheet.absoluteFill,
    zIndex: 0,
  },
  outsideMonth: {
    opacity: 0.42,
  },
  todayCell: {
    borderWidth: 2,
    borderColor: "#0F9F9A",
  },
  selectedDayCell: {
    borderColor: "#E2539A",
    borderWidth: 2,
  },
  dayPressed: {
    opacity: 0.75,
  },
  dayNumber: {
    color: "#34475A",
    fontWeight: "700",
    fontSize: 10,
    lineHeight: 12,
  },
  dayNumberBadge: {
    position: "absolute",
    top: 2,
    left: 2,
    minWidth: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.84)",
    borderRadius: 9,
    zIndex: 3,
  },
  pollAvatarStack: {
    position: "absolute",
    top: 22,
    left: 0,
    right: 0,
    height: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5,
  },
  pollAvatar: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
    backgroundColor: "#D5F7F0",
  },
  pollAvatarFallback: {
    alignItems: "center",
    justifyContent: "center",
  },
  pollAvatarInitials: {
    color: "#087E79",
    fontSize: 8,
    fontWeight: "900",
  },
  pollAvatarOverflow: {
    width: 15,
    height: 15,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: -2,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#087E79",
  },
  pollAvatarOverflowText: {
    color: "#087E79",
    fontSize: 10,
    fontWeight: "900",
  },
  invitationBadge: {
    position: "absolute",
    top: 3,
    right: 3,
    width: 15,
    height: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF1BD",
    borderRadius: 8,
    zIndex: 4,
  },
  invitationBadgeText: {
    color: "#856300",
    fontSize: 8,
    fontWeight: "800",
    lineHeight: 10,
  },
  noteBadge: {
    position: "absolute",
    top: 3,
    right: 21,
    width: 15,
    height: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#D5F7F0",
    borderRadius: 8,
    zIndex: 4,
  },
  noteBadgeText: {
    color: "#087E79",
    fontSize: 9,
    fontWeight: "800",
    lineHeight: 11,
  },
  outsideMonthText: {
    color: "#77899A",
  },
  todayText: {
    color: "#087E79",
    fontWeight: "800",
  },
  daySections: {
    flex: 1,
    width: "100%",
    overflow: "hidden",
    borderRadius: 10,
    zIndex: 1,
  },
  pollOwnerSections: {
    marginTop: 44,
  },
  pollAvatarHitTarget: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "52%",
    zIndex: 8,
    backgroundColor: "transparent",
  },
  dayPart: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    minHeight: 0,
  },
  wholeDayPart: {
    flexDirection: "column",
    paddingTop: 10,
  },
  afternoonPart: {
    paddingTop: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255, 255, 255, 0.7)",
  },
  pollSummarySection: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  pollSummaryPressable: {
    paddingVertical: 2,
  },
  pollSummaryCount: {
    color: "#263D52",
    fontSize: 8,
    lineHeight: 10,
    fontWeight: "800",
  },
  pollSummaryLabel: {
    color: "#34475A",
    fontSize: 7,
    lineHeight: 9,
    fontWeight: "700",
  },
  dayPartLabel: {
    color: "#5B7184",
    fontSize: 12,
    fontWeight: "800",
  },
  wholeDayStatusLabel: {
    color: "#3B1700",
    fontSize: 10,
    fontWeight: "800",
    textAlign: "center",
  },
  dayPartActiveText: {
    color: "#FFFFFF",
  },
  tbcText: {
    color: "#3B1700",
  },
  eventDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#C21868",
  },
  eventDotOnColor: {
    backgroundColor: "#FFFFFF",
  },
  zoomSliderContainer: {
    alignItems: "center",
    marginBottom: 10,
  },
  zoomSliderTitle: {
    color: "#5B7184",
    fontSize: 12,
    fontWeight: "700",
  },
  zoomSliderTrack: {
    width: 220,
    height: 40,
    justifyContent: "center",
  },
  zoomSliderRail: {
    position: "absolute",
    left: 10,
    right: 10,
    height: 4,
    backgroundColor: "#C8F3EC",
    borderRadius: 2,
  },
  zoomSliderThumb: {
    position: "absolute",
    top: 10,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#087E79",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  zoomSliderLabels: {
    width: 220,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  zoomSliderLabel: {
    color: "#5B7184",
    fontSize: 11,
  },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 10,
    marginTop: 18,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    color: "#4B6477",
    fontSize: 12,
  },
  selectedDateCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 23,
    borderWidth: 1,
    borderColor: "#F0BED6",
    padding: 16,
    marginTop: 18,
    shadowColor: "#C8789A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.09,
    shadowRadius: 8,
    elevation: 2,
  },
  availabilityNoteRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#F4FAF9",
    borderRadius: 16,
    padding: 12,
    marginBottom: 13,
  },
  availabilityNoteCopy: {
    flex: 1,
  },
  availabilityNoteLabel: {
    color: "#34475A",
    fontSize: 12,
    fontWeight: "800",
  },
  availabilityNoteText: {
    color: "#5B7184",
    fontSize: 13,
    lineHeight: 18,
    marginTop: 3,
  },
  scheduleQuickActions: {
    flexDirection: "row",
    gap: 9,
    marginTop: 10,
  },
  scheduleQuickAction: {
    flex: 1,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: "#087E79",
    paddingHorizontal: 9,
  },
  findQuickAction: {
    backgroundColor: "#E9DFFF",
  },
  createQuickActionText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
  },
  findQuickActionText: {
    color: "#7046A3",
    fontSize: 12,
    fontWeight: "900",
  },
  quickActionPressed: {
    opacity: 0.78,
  },
  noteActionButton: {
    minHeight: 34,
    alignSelf: "flex-start",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#D5F7F0",
    borderWidth: 1,
    borderColor: "#16B8AA",
    borderRadius: 13,
    paddingHorizontal: 11,
  },
  noteActionText: {
    color: "#087E79",
    fontSize: 12,
    fontWeight: "800",
  },
  selectedDateTitle: {
    color: "#263D52",
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 12,
  },
  pollDetailSummary: {
    gap: 10,
  },
  pollResponseEditor: {
    gap: 8,
  },
  pollDetailPart: {
    gap: 3,
  },
  createPollEventButton: {
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: "#D5F7F0",
    borderWidth: 1,
    borderColor: "#B7EAE1",
    paddingHorizontal: 12,
    marginTop: 2,
  },
  createPollEventButtonText: {
    color: "#087E79",
    fontSize: 12,
    fontWeight: "900",
  },
  pollAvailableNames: {
    color: "#5B7184",
    fontSize: 12,
    lineHeight: 18,
  },
  pollNameRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
  },
  pollNameItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  pollProfileName: {
    color: "#087E79",
    fontSize: 12,
    lineHeight: 18,
  },
  availablePeopleModalRoot: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: "rgba(19, 38, 48, 0.42)",
    padding: 22,
  },
  availablePeopleCard: {
    width: "100%",
    maxWidth: 440,
    maxHeight: "78%",
    alignSelf: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 20,
    shadowColor: "#102A33",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 8,
  },
  availablePeopleTitle: {
    color: "#263D52",
    fontSize: 20,
    fontWeight: "900",
  },
  availablePeopleDate: {
    color: "#5B7184",
    fontSize: 13,
    marginTop: 4,
    marginBottom: 14,
  },
  availablePeopleScroll: {
    flexShrink: 1,
  },
  availablePeopleList: {
    gap: 10,
  },
  availablePersonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#F4FAF9",
    borderRadius: 16,
    padding: 10,
  },
  availablePersonAvatarButton: {
    borderRadius: 24,
  },
  availablePersonAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: "#D5F7F0",
    backgroundColor: "#D5F7F0",
  },
  availablePersonAvatarFallback: {
    alignItems: "center",
    justifyContent: "center",
  },
  availablePersonInitials: {
    color: "#087E79",
    fontSize: 15,
    fontWeight: "900",
  },
  availablePersonCopy: {
    flex: 1,
  },
  availablePersonName: {
    color: "#087E79",
    fontSize: 15,
  },
  availablePersonHours: {
    color: "#5B7184",
    fontSize: 12,
    marginTop: 3,
  },
  availablePeopleEmpty: {
    color: "#5B7184",
    fontSize: 14,
    lineHeight: 20,
    paddingVertical: 16,
  },
  availablePeopleCloseButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#D5F7F0",
    borderRadius: 15,
    marginTop: 14,
  },
  availablePeopleCloseText: {
    color: "#087E79",
    fontSize: 14,
    fontWeight: "800",
  },
  noteModalRoot: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: "rgba(19, 38, 48, 0.42)",
    padding: 22,
  },
  noteModalCard: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 20,
    shadowColor: "#102A33",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 8,
  },
  noteModalTitle: {
    color: "#263D52",
    fontSize: 20,
    fontWeight: "800",
  },
  noteModalDate: {
    color: "#087E79",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 4,
    marginBottom: 14,
  },
  noteModalInput: {
    minHeight: 130,
    backgroundColor: "#F7FAFB",
    borderWidth: 1,
    borderColor: "#D9E3E7",
    borderRadius: 16,
    padding: 12,
    color: "#263D52",
    fontSize: 14,
  },
  pollNotesList: {
    gap: 12,
  },
  pollNoteItem: {
    backgroundColor: "#F4FAF9",
    borderRadius: 14,
    padding: 12,
  },
  pollNoteAuthor: {
    color: "#087E79",
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 4,
  },
  pollNoteText: {
    color: "#34475A",
    fontSize: 14,
    lineHeight: 20,
  },
  noteModalEmpty: {
    color: "#5B7184",
    fontSize: 14,
    lineHeight: 20,
    paddingVertical: 12,
  },
  noteModalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 9,
    marginTop: 16,
  },
  noteModalCloseButton: {
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F4F7F8",
    borderRadius: 15,
    paddingHorizontal: 15,
  },
  noteModalCloseText: {
    color: "#526879",
    fontSize: 13,
    fontWeight: "700",
  },
  noteModalSaveButton: {
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#087E79",
    borderRadius: 15,
    paddingHorizontal: 16,
  },
  noteModalSaveText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
  selectedEventList: {
    gap: 12,
  },
  selectedEvent: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  selectedEventPressed: {
    opacity: 0.75,
  },
  selectedEventPhoto: {
    width: 66,
    height: 66,
    borderRadius: 16,
  },
  selectedEventPhotoPlaceholder: {
    width: 66,
    height: 66,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFE1EF",
    borderRadius: 16,
  },
  selectedEventPhotoPlaceholderText: {
    color: "#C21868",
    fontSize: 23,
  },
  selectedEventInfo: {
    flex: 1,
  },
  selectedEventName: {
    color: "#263D52",
    fontSize: 15,
    fontWeight: "800",
  },
  selectedEventTime: {
    color: "#087E79",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 3,
  },
  selectedEventDetail: {
    color: "#5B7184",
    fontSize: 13,
    lineHeight: 18,
    marginTop: 3,
  },
  myEventBadge: {
    alignSelf: "flex-start",
    color: "#A41458",
    backgroundColor: "#FFE1EF",
    overflow: "hidden",
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 4,
    fontSize: 10,
    fontWeight: "800",
    marginTop: 7,
  },
  selectedEventLink: {
    color: "#087E79",
    fontSize: 12,
    fontWeight: "800",
    marginTop: 7,
  },
  noEventsText: {
    color: "#5B7184",
    fontSize: 14,
    lineHeight: 20,
  },
  note: {
    color: "#355965",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 18,
    textAlign: "center",
  },
});
