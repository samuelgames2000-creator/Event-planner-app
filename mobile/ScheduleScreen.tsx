import { useEffect, useRef, useState } from "react";
import {
  Image,
  ScrollView,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { createMonthDays, dateKey } from "./calendarUtils";
import { getOccurrenceOnDate } from "./eventUtils";
import type { PlannedEvent } from "./eventUtils";
import {
  ThemedPressable as Pressable,
  ThemedSafeAreaView as SafeAreaView,
  ThemedText as Text,
  ThemedView as View,
  useAppTheme,
} from "./Theme";

export type Availability = "unset" | "available" | "unavailable" | "tbc";
type DayPart = "morning" | "afternoon";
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
  events: PlannedEvent[];
  activeProfileId: string;
  activeProfileName: string;
  availability: ScheduleAvailability;
  onAvailabilityChange: (
    update: (current: ScheduleAvailability) => ScheduleAvailability
  ) => void;
};

export default function ScheduleScreen({
  onBack,
  events,
  activeProfileId,
  activeProfileName,
  availability,
  onAvailabilityChange,
}: ScheduleScreenProps) {
  const { darkMode } = useAppTheme();
  const { width: windowWidth } = useWindowDimensions();
  const [calendarDate, setCalendarDate] = useState(() => dateKey(new Date()));
  const [selectedDate, setSelectedDate] = useState(calendarDate);
  const [zoom, setZoom] = useState(0);
  const pinchStartDistance = useRef<number | null>(null);
  const pinchStartZoom = useRef<number | null>(null);
  const selectedDateValue = new Date(`${selectedDate}T00:00:00`);
  const calendarDateValue = new Date(`${calendarDate}T00:00:00`);

  const calendarWidth = Math.max(260, windowWidth - 24);
  const dayGap = 4 + 4 * zoom;
  const dayWidth = (calendarWidth - dayGap * 6) / 7;
  const dayHeight = 120 - 32 * zoom;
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
  const todayKey = dateKey(new Date());
  const periodTitle =
    zoom >= 1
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
    onAvailabilityChange((current) => {
      const dayStatus = current[key] ?? {
        morning: "unset",
        afternoon: "unset",
      };
      const nextIndex =
        (statusOrder.indexOf(dayStatus[part]) + 1) % statusOrder.length;
      return {
        ...current,
        [key]: { ...dayStatus, [part]: statusOrder[nextIndex] },
      };
    });
  }

  function setAvailabilityStatus(
    key: string,
    part: DayPart,
    status: Availability
  ) {
    setSelectedDate(key);
    onAvailabilityChange((current) => ({
      ...current,
      [key]: {
        ...(current[key] ?? { morning: "unset", afternoon: "unset" }),
        [part]: status,
      },
    }));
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
          accessibilityLabel="Back to home"
          onPress={onBack}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>Back to home</Text>
        </Pressable>
        <View style={styles.brandPill}>
          <View style={styles.brandDot} />
          <Text style={styles.appName}>Gather</Text>
        </View>
        <Text style={styles.profileContext}>
          Previewing as {activeProfileName}
        </Text>
        <Text style={styles.title}>Your schedule</Text>
        <Text style={styles.subtitle}>
          Set morning and afternoon separately. Tap a section to cycle through
          Available, Unavailable, and TBC.
        </Text>

        <View style={styles.monthNavigation}>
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
          <Text accessibilityLiveRegion="polite" style={styles.monthTitle}>
            {periodTitle}
          </Text>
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
        </View>

        <CalendarZoomSlider value={zoom} onChange={setZoom} />

        <View
          accessibilityLabel={`${
            zoom >= 1 ? "Monthly" : `${Math.round(zoom * 100)} percent zoom`
          } calendar. Each date has separate morning and afternoon availability.`}
          onTouchStart={handleCalendarTouchStart}
          onTouchMove={handleCalendarTouchMove}
          onTouchEnd={() => {
            pinchStartDistance.current = null;
            pinchStartZoom.current = null;
          }}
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
              {days.map((date) => {
                const key = dateKey(date);
                const dayStatus = availability[key] ?? {
                  morning: "unset",
                  afternoon: "unset",
                };
                const isCurrentMonth =
                  zoom < 1 ||
                  date.getMonth() === calendarDateValue.getMonth();
                const isToday = key === todayKey;
                const dayEvents = getEventsForDay(date);
                const hasInvitations = dayEvents.some(
                  ({ event }) => event.invitees.length > 0
                );
                const photoEvent = dayEvents.find(
                  (item) => item.event.photoUri
                );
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
                    {photoEvent && (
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
                    {hasInvitations && (
                      <View
                        accessibilityLabel="Event invitation on this date"
                        pointerEvents="none"
                        style={styles.invitationBadge}
                      >
                        <Text style={styles.invitationBadgeText}>✉</Text>
                      </View>
                    )}
                    <View style={styles.daySections}>
                      {(["afternoon", "morning"] as DayPart[]).map((part) => {
                        const status = dayStatus[part];
                        const partEvents =
                          part === "morning"
                            ? morningEvents
                            : afternoonEvents;
                        const partLabel = part === "morning" ? "AM" : "PM";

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
                            accessibilityHint="Tap to cycle availability. Long press to select the date without changing availability."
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
                                setAvailabilityStatus(key, part, nextStatus);
                              }
                            }}
                            onLongPress={() => setSelectedDate(key)}
                            onPress={() => cycleAvailability(key, part)}
                            style={({ pressed }) => [
                              styles.dayPart,
                              part === "afternoon" && styles.afternoonPart,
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
                      })}
                    </View>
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
          {selectedDateEvents.length ? (
            <View style={styles.selectedEventList}>
              {selectedDateEvents.map(({ event, occurrence }) => (
                <View key={event.id} style={styles.selectedEvent}>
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
                  </View>
                </View>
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
          Each date has separate morning and afternoon sections. Tap a section
          to cycle Available, Unavailable, TBC, and Not set. Event photos and
          details appear when you select their date. The full week stays
          visible at every zoom level. Pinch or drag the slider to expand from
          two weeks to the full month; the calendar follows the slider as it moves.
          Availability is not saved yet.
        </Text>
      </ScrollView>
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
  dayPart: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    minHeight: 0,
  },
  afternoonPart: {
    paddingTop: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255, 255, 255, 0.7)",
  },
  dayPartLabel: {
    color: "#5B7184",
    fontSize: 12,
    fontWeight: "800",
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
  selectedDateTitle: {
    color: "#263D52",
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 12,
  },
  selectedEventList: {
    gap: 12,
  },
  selectedEvent: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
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
