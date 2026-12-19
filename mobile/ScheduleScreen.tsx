import { useRef, useState } from "react";
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";

type Availability = "unset" | "available" | "tbc" | "unavailable";

const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const doubleTapInterval = 250;
const tapCycleOrder: Availability[] = ["unset", "available", "unavailable"];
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

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createMonthDays(month: Date) {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const gridStart = new Date(
    month.getFullYear(),
    month.getMonth(),
    1 - firstDay.getDay()
  );

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    return date;
  });
}

export default function ScheduleScreen({
  onBack,
}: {
  onBack: () => void;
}) {
  const [month, setMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );
  const [availability, setAvailability] = useState<Record<string, Availability>>(
    {}
  );
  const [scale, setScale] = useState(1);
  const lastTap = useRef<{ key: string; time: number } | null>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const ignoreNextPress = useRef(false);
  const pinchStartDistance = useRef<number | null>(null);
  const days = createMonthDays(month);
  const todayKey = dateKey(new Date());
  const monthTitle = month.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  function moveMonth(amount: number) {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
  }

  function cycleAvailability(key: string) {
    setAvailability((current) => {
      const currentStatus = current[key] ?? "unset";
      const currentIndex = tapCycleOrder.indexOf(currentStatus);
      const nextIndex = (Math.max(currentIndex, 0) + 1) % tapCycleOrder.length;
      return { ...current, [key]: tapCycleOrder[nextIndex] };
    });
  }

  function setTbc(key: string) {
    setAvailability((current) => ({ ...current, [key]: "tbc" }));
  }

  function setDayAvailability(key: string, value: Availability) {
    setAvailability((current) => ({ ...current, [key]: value }));
  }

  function handleDayPress(key: string) {
    if (ignoreNextPress.current) {
      ignoreNextPress.current = false;
      return;
    }

    const now = Date.now();
    if (
      lastTap.current?.key === key &&
      now - lastTap.current.time < doubleTapInterval
    ) {
      setTbc(key);
      lastTap.current = null;
      return;
    }

    lastTap.current = { key, time: now };
    cycleAvailability(key);
  }

  function handleTouchStart(event: {
    nativeEvent: { pageX: number; pageY: number };
  }) {
    touchStart.current = {
      x: event.nativeEvent.pageX,
      y: event.nativeEvent.pageY,
    };
  }

  function handleTouchEnd(key: string, event: {
    nativeEvent: { changedTouches: ArrayLike<{ pageX: number; pageY: number }> };
  }) {
    const start = touchStart.current;
    const touch = event.nativeEvent.changedTouches[0];
    touchStart.current = null;
    if (!start || !touch) return;

    const deltaX = touch.pageX - start.x;
    const deltaY = touch.pageY - start.y;
    if (Math.abs(deltaX) < 35 || Math.abs(deltaX) < Math.abs(deltaY)) return;

    ignoreNextPress.current = true;
    lastTap.current = null;
    if (deltaX > 0) {
      setDayAvailability(key, "available");
    } else {
      setDayAvailability(
        key,
        availability[key] === "available" ? "unset" : "unavailable"
      );
    }
  }

  function handleCalendarTouchStart(event: {
    nativeEvent: { touches: ArrayLike<{ pageX: number; pageY: number }> };
  }) {
    const touches = event.nativeEvent.touches;
    if (touches.length < 2) {
      pinchStartDistance.current = null;
      return;
    }
    const first = touches[0];
    const second = touches[1];
    pinchStartDistance.current = Math.hypot(
      first.pageX - second.pageX,
      first.pageY - second.pageY
    );
  }

  function handleCalendarTouchMove(event: {
    nativeEvent: { touches: ArrayLike<{ pageX: number; pageY: number }> };
  }) {
    const touches = event.nativeEvent.touches;
    if (touches.length < 2 || pinchStartDistance.current === null) return;

    const first = touches[0];
    const second = touches[1];
    const distance = Math.hypot(
      first.pageX - second.pageX,
      first.pageY - second.pageY
    );
    const change = distance - pinchStartDistance.current;
    if (Math.abs(change) >= 24) {
      setScale((current) =>
        Math.max(0.8, Math.min(1.3, current + (change > 0 ? 0.1 : -0.1)))
      );
      pinchStartDistance.current = distance;
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to sign in"
          onPress={onBack}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>Back to sign in</Text>
        </Pressable>
        <View style={styles.brandPill}>
          <View style={styles.brandDot} />
          <Text style={styles.appName}>Gather</Text>
        </View>
        <Text style={styles.title}>Your schedule</Text>
        <Text style={styles.subtitle}>
          Mark the days you are free, busy, or TBC.
        </Text>

        <View style={styles.monthNavigation}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            onPress={() => moveMonth(-1)}
            style={styles.arrowButton}
          >
            <Text style={styles.arrowText}>{"<"}</Text>
          </Pressable>
          <Text accessibilityLiveRegion="polite" style={styles.monthTitle}>
            {monthTitle}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next month"
            onPress={() => moveMonth(1)}
            style={styles.arrowButton}
          >
            <Text style={styles.arrowText}>{">"}</Text>
          </Pressable>
        </View>

        <View style={styles.zoomControls}>
          <Text style={styles.zoomLabel}>Calendar size</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Zoom out"
            onPress={() => setScale((current) => Math.max(0.8, current - 0.1))}
            style={styles.zoomButton}
          >
            <Text style={styles.zoomButtonText}>A-</Text>
          </Pressable>
          <Text style={styles.zoomValue}>{Math.round(scale * 100)}%</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Zoom in"
            onPress={() => setScale((current) => Math.min(1.3, current + 0.1))}
            style={styles.zoomButton}
          >
            <Text style={styles.zoomButtonText}>A+</Text>
          </Pressable>
        </View>

        <View
          accessibilityLabel="Monthly calendar. Pinch with two fingers to zoom."
          onTouchStart={handleCalendarTouchStart}
          onTouchMove={handleCalendarTouchMove}
          onTouchEnd={() => {
            pinchStartDistance.current = null;
          }}
        >
          <View style={styles.weekHeader}>
            {weekDays.map((day) => (
              <Text key={day} style={styles.weekDay}>
                {day}
              </Text>
            ))}
          </View>
          <View style={styles.calendarGrid}>
            {days.map((date) => {
              const key = dateKey(date);
              const status = availability[key] ?? "unset";
              const isCurrentMonth = date.getMonth() === month.getMonth();
              const isToday = key === todayKey;

              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={`${date.toLocaleDateString(undefined, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}: ${statusLabels[status]}`}
                  accessibilityHint="Swipe right for available. Swipe left on an available day to clear it, or swipe left again from blank to mark unavailable. Quick double tap for TBC, or tap to cycle status."
                  accessibilityActions={[
                    { name: "increment", label: "Set next availability" },
                    { name: "decrement", label: "Set previous availability" },
                    { name: "tbc", label: "Set TBC" },
                  ]}
                  onAccessibilityAction={(event) => {
                    if (event.nativeEvent.actionName === "increment") {
                      cycleAvailability(key);
                    } else if (event.nativeEvent.actionName === "decrement") {
                      setAvailability((current) => {
                        const currentStatus = current[key] ?? "unset";
                        const currentIndex = tapCycleOrder.indexOf(currentStatus);
                        const previousIndex =
                          (Math.max(currentIndex, 0) - 1 + tapCycleOrder.length) %
                          tapCycleOrder.length;
                        return {
                          ...current,
                          [key]: tapCycleOrder[previousIndex],
                        };
                      });
                    } else if (event.nativeEvent.actionName === "tbc") {
                      setTbc(key);
                    }
                  }}
                  onPress={() => handleDayPress(key)}
                  onTouchStart={handleTouchStart}
                  onTouchEnd={(event) => handleTouchEnd(key, event)}
                  style={({ pressed }) => [
                    styles.dayCell,
                    { minHeight: 54 * scale },
                    !isCurrentMonth && styles.outsideMonth,
                    isToday && styles.todayCell,
                    status !== "unset" && {
                      backgroundColor: statusColors[status],
                      borderColor: statusColors[status],
                    },
                    pressed && styles.dayPressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayNumber,
                      { fontSize: 15 * scale },
                      !isCurrentMonth && styles.outsideMonthText,
                      isToday && styles.todayText,
                      status !== "unset" && {
                        color: status === "tbc" ? "#3B1700" : "#FFFFFF",
                      },
                    ]}
                  >
                    {date.getDate()}
                  </Text>
                  {status !== "unset" && (
                    <View
                      style={[
                        styles.statusDot,
                        {
                          backgroundColor:
                            status === "tbc" ? "#3B1700" : "#FFFFFF",
                        },
                      ]}
                    />
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>

        <View accessibilityLabel="Availability key" style={styles.legend}>
          {(["available", "tbc", "unavailable"] as Availability[]).map(
            (status) => (
              <View key={status} style={styles.legendItem}>
                <View
                  style={[
                    styles.legendDot,
                    { backgroundColor: statusColors[status] },
                  ]}
                />
                <Text style={styles.legendText}>{statusLabels[status]}</Text>
              </View>
            )
          )}
        </View>
        <Text style={styles.note}>
          Swipe right for available. Swipe left on an available day to clear
          it, or swipe left again from blank to mark unavailable. Quick double
          tap for TBC; a regular tap cycles the other statuses. Use A- and A+ or
          pinch to resize. Your changes are not saved yet.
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
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#F0BED6",
    paddingHorizontal: 9,
    marginBottom: 14,
    shadowColor: "#E2539A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 9,
    elevation: 2,
  },
  arrowButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 24,
    backgroundColor: "#C8F3EC",
  },
  arrowText: {
    color: "#087E79",
    fontSize: 25,
    fontWeight: "700",
  },
  monthTitle: {
    color: "#263D52",
    fontSize: 19,
    fontWeight: "700",
  },
  zoomControls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 10,
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#F2D5E2",
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginBottom: 14,
  },
  zoomLabel: {
    color: "#5B7184",
    fontSize: 13,
    marginRight: "auto",
  },
  zoomButton: {
    minWidth: 44,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: "#FFD2E7",
  },
  zoomButtonText: {
    color: "#C21868",
    fontSize: 16,
    fontWeight: "700",
  },
  zoomValue: {
    minWidth: 42,
    color: "#5B7184",
    fontSize: 13,
    textAlign: "center",
  },
  weekHeader: {
    flexDirection: "row",
    marginBottom: 6,
  },
  weekDay: {
    flex: 1,
    color: "#5B7184",
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
    paddingVertical: 8,
  },
  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 4,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#F0CBE0",
    padding: 6,
    shadowColor: "#D86A9C",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.09,
    shadowRadius: 12,
    elevation: 3,
  },
  dayCell: {
    width: "13%",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#F2D8E5",
    backgroundColor: "#FFFFFF",
  },
  outsideMonth: {
    opacity: 0.42,
  },
  todayCell: {
    borderWidth: 2,
    borderColor: "#0F9F9A",
  },
  dayPressed: {
    opacity: 0.65,
  },
  dayNumber: {
    color: "#34475A",
    fontWeight: "600",
  },
  outsideMonthText: {
    color: "#77899A",
  },
  todayText: {
    color: "#087E79",
    fontWeight: "800",
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 5,
    marginTop: 4,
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
    gap: 7,
    backgroundColor: "#FFE5F0",
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  legendText: {
    color: "#4B6477",
    fontSize: 13,
  },
  note: {
    color: "#355965",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 18,
    textAlign: "center",
  },
});
