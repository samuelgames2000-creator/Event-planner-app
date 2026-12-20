import { useEffect, useState } from "react";
import * as ImagePicker from "expo-image-picker";
import DateTimePicker from "@react-native-community/datetimepicker";
import {
  Alert,
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
} from "react-native";
import { createMonthDays, dateKey, parseDateKey } from "./calendarUtils";
import { getNextOccurrence } from "./eventUtils";
import type {
  AvailabilityPollStatus,
  AvailabilityRequest,
  EventRsvpStatus,
  PlannedEvent,
  RepeatFrequency,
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

type EventsScreenProps = {
  onOpenProfile: (profileId: string) => void;
  events: PlannedEvent[];
  activeProfileId: string;
  activeProfileName: string;
  friends: InviteableFriend[];
  suggestedProfiles: InviteableFriend[];
  availabilityRequests: AvailabilityRequest[];
  focusedEventId?: string | null;
  editingEvent?: PlannedEvent | null;
  initialAction?: "create" | "find-date" | null;
  initialEventDate?: string | null;
  onOpenEvent: (eventId: string) => void;
  onCreateEvent: (event: PlannedEvent) => void;
  onUpdateEvent: (event: PlannedEvent) => void;
  onCancelEdit: () => void;
  onInitialActionHandled: () => void;
  onCreateAvailabilityRequest: (request: AvailabilityRequest) => void;
  onOpenAvailabilityRequest: (requestId: string, date?: string) => void;
  onClearEventFocus: () => void;
  onDeleteEvent: (eventId: string) => void;
  onRespondToInvite: (eventId: string, response: EventRsvpStatus) => void;
  onBack: () => void;
};

type EventFilter = "upcoming" | "mine";
type InviteList = "friends" | "suggested";
type InviteableFriend = { id: string; name: string };
type BestDateGroup = { score: number; dates: string[] };

const weekDays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function formatPollDate(date: string) {
  return (
    parseDateKey(date)?.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    }) ?? date
  );
}

function getPollDates(startDate: string, endDate: string) {
  const start = parseDateKey(startDate);
  const end = parseDateKey(endDate);
  if (!start || !end || end < start) return [];

  const dates: string[] = [];
  const date = new Date(start);
  while (date <= end) {
    dates.push(dateKey(date));
    date.setDate(date.getDate() + 1);
  }
  return dates;
}

function getBestPollDates(request: AvailabilityRequest) {
  const statusScore: Record<AvailabilityPollStatus, number> = {
    available: 2,
    tbc: 1,
    unavailable: 0,
    unset: 0,
  };
  const hasResponses = Object.values(request.responses).some((profileDays) =>
    Object.values(profileDays).some(
      (dayResponse) =>
        (dayResponse.morning !== undefined &&
          dayResponse.morning !== "unset") ||
        (dayResponse.afternoon !== undefined &&
          dayResponse.afternoon !== "unset")
    )
  );
  const rankedDates = getPollDates(request.startDate, request.endDate)
    .map((date) => ({
      date,
      score: request.inviteeIds.reduce((total, inviteeId) => {
        const response = request.responses[inviteeId]?.[date];
        return (
          total +
          statusScore[response?.morning ?? "unset"] +
          statusScore[response?.afternoon ?? "unset"]
        );
      }, 0),
    }))
    .sort(
      (first, second) =>
        second.score - first.score || first.date.localeCompare(second.date)
    );
  const cutoffScore =
    rankedDates[Math.min(2, rankedDates.length - 1)]?.score;
  const topDates =
    cutoffScore === undefined
      ? []
      : rankedDates.filter(({ score }) => score >= cutoffScore);
  const dateGroups = topDates.reduce<BestDateGroup[]>((groups, item) => {
    const existingGroup = groups.find((group) => group.score === item.score);
    if (existingGroup) {
      existingGroup.dates.push(item.date);
    } else {
      groups.push({ score: item.score, dates: [item.date] });
    }
    return groups;
  }, []);
  return { dateGroups, hasResponses };
}

function parseEventDate(dateText: string, timeText: string) {
  const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText.trim());
  const timeParts = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeText.trim());
  if (!dateParts || !timeParts) return null;

  const year = Number(dateParts[1]);
  const month = Number(dateParts[2]);
  const day = Number(dateParts[3]);
  const hour = Number(timeParts[1]);
  const minute = Number(timeParts[2]);
  const date = new Date(year, month - 1, day, hour, minute);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date.getTime();
}

function formatEventDate(timestamp: number) {
  const date = new Date(timestamp);
  return `${date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  })} · ${date.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  })}`;
}

function getDefaultAvailabilityRange() {
  const start = new Date();
  start.setDate(start.getDate() + 1);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 13);
  return { start, end };
}

export default function EventsScreen({
  onOpenProfile,
  events,
  activeProfileId,
  activeProfileName,
  friends,
  suggestedProfiles,
  availabilityRequests,
  focusedEventId = null,
  editingEvent = null,
  initialAction = null,
  initialEventDate = null,
  onOpenEvent,
  onCreateEvent,
  onUpdateEvent,
  onCancelEdit,
  onInitialActionHandled,
  onCreateAvailabilityRequest,
  onOpenAvailabilityRequest,
  onClearEventFocus,
  onDeleteEvent,
  onRespondToInvite,
  onBack,
}: EventsScreenProps) {
  const { darkMode } = useAppTheme();
  const [initialAvailabilityRange] = useState(getDefaultAvailabilityRange);
  const [filter, setFilter] = useState<EventFilter>("upcoming");
  const [showCreateForm, setShowCreateForm] = useState(
    initialAction === "create"
  );
  const [showAvailabilityForm, setShowAvailabilityForm] = useState(
    initialAction === "find-date"
  );
  const [returnToScheduleOnFormBack] = useState(initialAction !== null);
  const [availabilityTitle, setAvailabilityTitle] = useState("");
  const [requestStartDate, setRequestStartDate] = useState<Date | null>(() =>
    initialAction === "find-date" ? initialAvailabilityRange.start : null
  );
  const [requestEndDate, setRequestEndDate] = useState<Date | null>(() =>
    initialAction === "find-date" ? initialAvailabilityRange.end : null
  );
  const [showRequestStartPicker, setShowRequestStartPicker] = useState(false);
  const [showRequestEndPicker, setShowRequestEndPicker] = useState(false);
  const [availabilityFormMessage, setAvailabilityFormMessage] = useState("");
  const [title, setTitle] = useState("");
  const [dateText, setDateText] = useState(initialEventDate ?? "");
  const [timeText, setTimeText] = useState("18:00");
  const [calendarMonth, setCalendarMonth] = useState(
    () => {
      const initialDate = parseDateKey(initialEventDate ?? "") ?? new Date();
      return new Date(
        initialDate.getFullYear(),
        initialDate.getMonth(),
        1
      );
    }
  );
  const [showDateCalendar, setShowDateCalendar] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [location, setLocation] = useState("");
  const [cost, setCost] = useState("");
  const [details, setDetails] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [inviteesText, setInviteesText] = useState("");
  const [selectedFriendIds, setSelectedFriendIds] = useState<string[]>([]);
  const [inviteList, setInviteList] = useState<InviteList>("friends");
  const [recurrence, setRecurrence] = useState<RepeatFrequency>("none");
  const [formMessage, setFormMessage] = useState("");
  const [bestDateGroupPopup, setBestDateGroupPopup] = useState<{
    requestId: string;
    requestTitle: string;
    dates: string[];
  } | null>(null);

  useEffect(() => {
    if (initialAction) onInitialActionHandled();
  }, [initialAction, onInitialActionHandled]);

  function prepareEditForm(event: PlannedEvent) {
    const eventDate = new Date(event.startsAt);
    const selectableProfiles = [...friends, ...suggestedProfiles];
    const selectedProfiles = selectableProfiles.filter((profile) =>
      event.inviteeIds.includes(profile.id)
    );
    setTitle(event.title);
    setDateText(dateKey(eventDate));
    setTimeText(
      `${String(eventDate.getHours()).padStart(2, "0")}:${String(
        eventDate.getMinutes()
      ).padStart(2, "0")}`
    );
    setCalendarMonth(
      new Date(eventDate.getFullYear(), eventDate.getMonth(), 1)
    );
    setLocation(event.location);
    setCost(event.cost);
    setDetails(event.details);
    setPhotoUri(event.photoUri);
    setSelectedFriendIds(selectedProfiles.map((profile) => profile.id));
    setInviteesText(event.invitees.slice(event.inviteeIds.length).join(", "));
    setRecurrence(event.recurrence);
    setInviteList("friends");
    setFormMessage("");
    setShowAvailabilityForm(false);
    setShowCreateForm(true);
  }

  useEffect(() => {
    if (editingEvent) prepareEditForm(editingEvent);
  }, [editingEvent]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (showRequestStartPicker) {
          setShowRequestStartPicker(false);
        } else if (showRequestEndPicker) {
          setShowRequestEndPicker(false);
        } else if (showTimePicker) {
          setShowTimePicker(false);
        } else if (showDateCalendar) {
          setShowDateCalendar(false);
        } else if (showCreateForm || showAvailabilityForm) {
          if (editingEvent) {
            onCancelEdit();
          } else if (returnToScheduleOnFormBack) {
            onBack();
          } else {
            setShowCreateForm(false);
            setShowAvailabilityForm(false);
            setFormMessage("");
          }
        } else if (focusedEventId) {
          onClearEventFocus();
        } else {
          onBack();
        }
        return true;
      }
    );

    return () => subscription.remove();
  }, [
    onBack,
    onCancelEdit,
    editingEvent,
    showAvailabilityForm,
    showCreateForm,
    showDateCalendar,
    focusedEventId,
    onClearEventFocus,
    returnToScheduleOnFormBack,
    showRequestEndPicker,
    showRequestStartPicker,
    showTimePicker,
  ]);

  const now = Date.now();
  const calendarDays = createMonthDays(calendarMonth);
  const selectedDate = parseDateKey(dateText);
  const todayDate = new Date();
  todayDate.setHours(0, 0, 0, 0);
  const currentMonth = new Date(
    todayDate.getFullYear(),
    todayDate.getMonth(),
    1
  );
  const visibleEvents = events
    .filter(
      (event) =>
        focusedEventId
          ? event.id === focusedEventId
          : event.createdById === activeProfileId ||
            event.inviteeIds.includes(activeProfileId)
    )
    .map((event) => ({ event, nextOccurrence: getNextOccurrence(event, now) }))
    .filter((item) => {
      if (focusedEventId) return true;
      return (
        item.nextOccurrence !== null &&
        (filter === "upcoming" ||
          item.event.createdById === activeProfileId)
      );
    })
    .sort(
      (first, second) =>
        (first.nextOccurrence ?? 0) - (second.nextOccurrence ?? 0)
    );
  const visibleInviteProfiles =
    inviteList === "friends" ? friends : suggestedProfiles;
  const visibleAvailabilityRequests = availabilityRequests.filter(
    (request) =>
      request.createdById === activeProfileId ||
      request.inviteeIds.includes(activeProfileId)
  );

  function resetForm() {
    setTitle("");
    setDateText("");
    setTimeText("18:00");
    setCalendarMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    setShowDateCalendar(false);
    setShowTimePicker(false);
    setLocation("");
    setCost("");
    setDetails("");
    setPhotoUri(null);
    setInviteesText("");
    setSelectedFriendIds([]);
    setInviteList("friends");
    setRecurrence("none");
    setFormMessage("");
  }

  function confirmDeleteEvent(event: PlannedEvent) {
    Alert.alert(
      "Delete this event?",
      "This will remove the event and any recurring dates from your preview.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => onDeleteEvent(event.id),
        },
      ]
    );
  }

  function toggleFriendInvite(profileId: string) {
    setSelectedFriendIds((currentIds) =>
      currentIds.includes(profileId)
        ? currentIds.filter((id) => id !== profileId)
        : [...currentIds, profileId]
    );
  }

  function toggleDateCalendar() {
    const dateToShow = selectedDate ?? new Date();
    setCalendarMonth(
      new Date(dateToShow.getFullYear(), dateToShow.getMonth(), 1)
    );
    setShowDateCalendar((isOpen) => !isOpen);
    setShowTimePicker(false);
  }

  function changeCalendarMonth(amount: number) {
    setCalendarMonth(
      (current) =>
        new Date(current.getFullYear(), current.getMonth() + amount, 1)
    );
  }

  function selectEventDate(date: Date) {
    setDateText(dateKey(date));
    setShowDateCalendar(false);
    setFormMessage("");
  }

  function getTimePickerValue() {
    const value = new Date(selectedDate ?? new Date());
    const timeParts = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeText);
    value.setHours(
      timeParts ? Number(timeParts[1]) : 18,
      timeParts ? Number(timeParts[2]) : 0,
      0,
      0
    );
    return value;
  }

  function handleTimeChange(event: { type: string }, value?: Date) {
    if (Platform.OS === "android") {
      setShowTimePicker(false);
    }

    if (event.type === "set" && value) {
      setTimeText(
        `${String(value.getHours()).padStart(2, "0")}:${String(
          value.getMinutes()
        ).padStart(2, "0")}`
      );
    }
  }

  async function choosePhoto() {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setFormMessage(
          "Allow photo access in your phone settings to add an event photo."
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setPhotoUri(result.assets[0].uri);
        setFormMessage("");
      }
    } catch (error) {
      setFormMessage(
        error instanceof Error
          ? `Could not open your photo library: ${error.message}`
          : "Could not open your photo library."
      );
    }
  }

  function saveEvent() {
    const trimmedTitle = title.trim();
    const startsAt = parseEventDate(dateText, timeText);

    if (!trimmedTitle) {
      setFormMessage("Add a name for your event.");
      return;
    }

    if (startsAt === null) {
      setFormMessage("Enter a real date as YYYY-MM-DD and a time as HH:MM.");
      return;
    }

    if (
      startsAt <= Date.now() &&
      (!editingEvent || startsAt !== editingEvent.startsAt)
    ) {
      setFormMessage("Choose a date and time in the future.");
      return;
    }

    const inviteProfiles = [...friends, ...suggestedProfiles];
    const selectedProfiles = inviteProfiles.filter((profile) =>
      selectedFriendIds.includes(profile.id)
    );
    const manualInvitees = inviteesText
      .split(",")
      .map((invitee) => invitee.trim())
      .filter(Boolean);
    const allInvitees = [
      ...selectedProfiles.map((profile) => profile.name),
      ...manualInvitees,
    ];
    const invitees = Array.from(new Set(allInvitees));
    const responses: Record<string, EventRsvpStatus> = {};
    selectedProfiles.forEach((profile) => {
      responses[profile.id] =
        editingEvent?.responses[profile.id] ?? "pending";
    });

    if (editingEvent) {
      onUpdateEvent({
        ...editingEvent,
        title: trimmedTitle,
        startsAt,
        location: location.trim(),
        cost: cost.trim(),
        details: details.trim(),
        photoUri,
        invitees,
        inviteeIds: selectedProfiles.map((profile) => profile.id),
        responses,
        recurrence,
      });
    } else {
      onCreateEvent({
        id: `${Date.now()}`,
        title: trimmedTitle,
        createdById: activeProfileId,
        createdByName: activeProfileName,
        startsAt,
        location: location.trim(),
        cost: cost.trim(),
        details: details.trim(),
        photoUri,
        invitees,
        inviteeIds: selectedProfiles.map((profile) => profile.id),
        responses,
        recurrence,
      });
    }
    resetForm();
    setFilter("upcoming");
    setShowCreateForm(false);
  }

  function openCreateForm() {
    resetForm();
    setShowAvailabilityForm(false);
    setShowCreateForm(true);
  }

  function openAvailabilityForm() {
    const { start, end } = getDefaultAvailabilityRange();
    setAvailabilityTitle("");
    setRequestStartDate(start);
    setRequestEndDate(end);
    setSelectedFriendIds([]);
    setInviteList("friends");
    setAvailabilityFormMessage("");
    setShowCreateForm(false);
    setShowAvailabilityForm(true);
  }

  function createAvailabilityRequest() {
    const trimmedTitle = availabilityTitle.trim();
    const selectedProfiles = [...friends, ...suggestedProfiles].filter(
      (profile) => selectedFriendIds.includes(profile.id)
    );
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (!trimmedTitle) {
      setAvailabilityFormMessage("Add a name for what you’re planning.");
      return;
    }
    if (!requestStartDate || !requestEndDate) {
      setAvailabilityFormMessage("Choose a start and end date.");
      return;
    }
    if (requestStartDate < today || requestEndDate < requestStartDate) {
      setAvailabilityFormMessage(
        "Choose a future date range with the end date on or after the start date."
      );
      return;
    }
    if (!selectedProfiles.length) {
      setAvailabilityFormMessage("Select at least one person to ask.");
      return;
    }

    onCreateAvailabilityRequest({
      id: `${Date.now()}`,
      title: trimmedTitle,
      createdById: activeProfileId,
      createdByName: activeProfileName,
      startDate: dateKey(requestStartDate),
      endDate: dateKey(requestEndDate),
      inviteeIds: selectedProfiles.map((profile) => profile.id),
      invitees: selectedProfiles.map((profile) => profile.name),
      responses: {},
    });
    setShowAvailabilityForm(false);
    setAvailabilityFormMessage("");
  }

  function handleRequestDateChange(
    event: { type: string },
    value: Date | undefined,
    target: "start" | "end"
  ) {
    if (target === "start") setShowRequestStartPicker(false);
    else setShowRequestEndPicker(false);
    if (event.type !== "set" || !value) return;

    value.setHours(0, 0, 0, 0);
    if (target === "start") {
      setRequestStartDate(value);
      setRequestEndDate((currentEnd) =>
        currentEnd && currentEnd < value ? new Date(value) : currentEnd
      );
    } else {
      setRequestEndDate(value);
    }
    setAvailabilityFormMessage("");
  }

  function handleBackPress() {
    if (showRequestStartPicker) {
      setShowRequestStartPicker(false);
    } else if (showRequestEndPicker) {
      setShowRequestEndPicker(false);
    } else if (showTimePicker) {
      setShowTimePicker(false);
    } else if (showDateCalendar) {
      setShowDateCalendar(false);
    } else if (showCreateForm || showAvailabilityForm) {
      if (editingEvent) {
        onCancelEdit();
      } else if (returnToScheduleOnFormBack) {
        onBack();
      } else {
        setShowCreateForm(false);
        setShowAvailabilityForm(false);
        setFormMessage("");
      }
    } else {
      onBack();
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle={darkMode ? "light-content" : "dark-content"} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.keyboardArea}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable
            accessibilityRole="button"
            onPress={
              showCreateForm || showAvailabilityForm
                ? handleBackPress
                : focusedEventId
                  ? onClearEventFocus
                  : handleBackPress
            }
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>
              {showCreateForm || showAvailabilityForm
                ? editingEvent
                  ? "‹  Event"
                  : returnToScheduleOnFormBack
                    ? "‹  Schedule"
                    : "‹  Events"
                : focusedEventId
                ? "‹  All events"
                  : "‹  Home"}
            </Text>
          </Pressable>

          <View style={styles.brandPill}>
            <View style={styles.brandDot} />
            <Text style={styles.brandName}>Gather</Text>
          </View>

          <Text style={styles.profileContext}>
            Previewing as {activeProfileName}
          </Text>
          <Text style={styles.eyebrow}>MAKE A PLAN</Text>
          <Text style={styles.title}>
            {showAvailabilityForm
              ? "Find a date"
              : showCreateForm
                ? editingEvent
                  ? "Edit event"
                  : "Create an event"
                : "Events"}
          </Text>
          <Text style={styles.subtitle}>
            {showAvailabilityForm
              ? "Choose a date range and ask people which days work for them."
              : showCreateForm
                ? editingEvent
                  ? "Update the event details and invitees."
                  : "Add the details and choose who to invite. This preview keeps everything on this device."
                : "See what’s coming up, from soonest to furthest away."}
          </Text>

          {showAvailabilityForm ? (
            <View style={styles.formCard}>
              <Text style={styles.fieldLabel}>What are you planning?</Text>
              <TextInput
                accessibilityLabel="Availability request name"
                onChangeText={setAvailabilityTitle}
                placeholder="e.g. Family weekend away"
                placeholderTextColor="#84939F"
                returnKeyType="next"
                style={styles.input}
                value={availabilityTitle}
              />

              <Text style={styles.fieldLabel}>Date range</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowRequestStartPicker(true)}
                style={styles.pickerButton}
              >
                <Text style={styles.pickerButtonText}>
                  {requestStartDate
                    ? `From · ${requestStartDate.toLocaleDateString(undefined, {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                      })}`
                    : "Choose start date"}
                </Text>
                <Text style={styles.pickerIcon}>▦</Text>
              </Pressable>
              {showRequestStartPicker && requestStartDate && (
                <DateTimePicker
                  display={Platform.OS === "ios" ? "spinner" : "default"}
                  minimumDate={todayDate}
                  mode="date"
                  onChange={(event, value) =>
                    handleRequestDateChange(event, value, "start")
                  }
                  value={requestStartDate}
                />
              )}
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowRequestEndPicker(true)}
                style={styles.pickerButton}
              >
                <Text style={styles.pickerButtonText}>
                  {requestEndDate
                    ? `To · ${requestEndDate.toLocaleDateString(undefined, {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                      })}`
                    : "Choose end date"}
                </Text>
                <Text style={styles.pickerIcon}>▦</Text>
              </Pressable>
              {showRequestEndPicker && requestEndDate && (
                <DateTimePicker
                  display={Platform.OS === "ios" ? "spinner" : "default"}
                  minimumDate={requestStartDate ?? todayDate}
                  mode="date"
                  onChange={(event, value) =>
                    handleRequestDateChange(event, value, "end")
                  }
                  value={requestEndDate}
                />
              )}

              <Text style={styles.fieldLabel}>Ask people</Text>
              <View style={styles.inviteTabs}>
                {(
                  [
                    ["friends", "My friends"],
                    ["suggested", "Suggested"],
                  ] as [InviteList, string][]
                ).map(([list, label]) => (
                  <Pressable
                    key={list}
                    accessibilityRole="button"
                    accessibilityState={{ selected: inviteList === list }}
                    onPress={() => setInviteList(list)}
                    style={[
                      styles.inviteTab,
                      inviteList === list && styles.inviteTabSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.inviteTabText,
                        inviteList === list && styles.inviteTabTextSelected,
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {visibleInviteProfiles.length ? (
                <View style={styles.inviteeList}>
                  {visibleInviteProfiles.map((profile) => {
                    const selected = selectedFriendIds.includes(profile.id);
                    return (
                      <Pressable
                        key={profile.id}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: selected }}
                        onPress={() => toggleFriendInvite(profile.id)}
                        style={({ pressed }) => [
                          styles.inviteeOption,
                          pressed && styles.buttonPressed,
                        ]}
                      >
                        <View
                          style={[
                            styles.inviteeCheckbox,
                            selected && styles.inviteeCheckboxSelected,
                          ]}
                        >
                          <Text
                            style={[
                              styles.inviteeCheckboxText,
                              selected && styles.inviteeCheckboxTextSelected,
                            ]}
                          >
                            {selected ? "✓" : ""}
                          </Text>
                        </View>
                        <Text style={styles.inviteeName}>{profile.name}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <View style={styles.friendPlaceholder}>
                  <Text style={styles.friendPlaceholderTitle}>
                    {inviteList === "friends"
                      ? "No friends to ask yet"
                      : "No suggested profiles available"}
                  </Text>
                </View>
              )}

              {availabilityFormMessage ? (
                <Text accessibilityLiveRegion="polite" style={styles.formMessage}>
                  {availabilityFormMessage}
                </Text>
              ) : null}
              <Pressable
                accessibilityRole="button"
                onPress={createAvailabilityRequest}
                style={({ pressed }) => [
                  styles.primaryButton,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={styles.primaryButtonText}>
                  Send availability request
                </Text>
              </Pressable>
              <Text style={styles.formNote}>
                People can mark each day available, maybe, or unavailable.
                Responses stay in this preview until the app restarts.
              </Text>
            </View>
          ) : showCreateForm ? (
            <View style={styles.formCard}>
              <Text style={styles.fieldLabel}>Event photo (optional)</Text>
              {photoUri ? (
                <View style={styles.photoPreviewContainer}>
                  <Image
                    accessibilityLabel="Selected event photo"
                    source={{ uri: photoUri }}
                    style={styles.photoPreview}
                  />
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setPhotoUri(null)}
                    style={styles.removePhotoButton}
                  >
                    <Text style={styles.removePhotoText}>Remove photo</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={choosePhoto}
                  style={styles.photoButton}
                >
                  <Text style={styles.photoButtonText}>＋ Add a photo</Text>
                </Pressable>
              )}

              <Text style={styles.fieldLabel}>Event name</Text>
              <TextInput
                accessibilityLabel="Event name"
                onChangeText={setTitle}
                placeholder="e.g. Family dinner"
                placeholderTextColor="#84939F"
                returnKeyType="next"
                style={styles.input}
                value={title}
              />

              <Text style={styles.fieldLabel}>Date</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  selectedDate
                    ? `Event date, ${selectedDate.toLocaleDateString()}`
                    : "Choose event date"
                }
                accessibilityState={{ expanded: showDateCalendar }}
                onPress={toggleDateCalendar}
                style={styles.pickerButton}
              >
                <Text
                  style={[
                    styles.pickerButtonText,
                    !selectedDate && styles.pickerPlaceholder,
                  ]}
                >
                  {selectedDate
                    ? selectedDate.toLocaleDateString(undefined, {
                        weekday: "long",
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })
                    : "Tap to choose a date"}
                </Text>
                <Text style={styles.pickerIcon}>▦</Text>
              </Pressable>

              {showDateCalendar && (
                <View style={styles.miniCalendar}>
                  <View style={styles.miniCalendarHeader}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Previous calendar month"
                      disabled={
                        calendarMonth.getFullYear() === currentMonth.getFullYear() &&
                        calendarMonth.getMonth() === currentMonth.getMonth()
                      }
                      onPress={() => changeCalendarMonth(-1)}
                      style={styles.miniCalendarArrow}
                    >
                      <Text style={styles.miniCalendarArrowText}>‹</Text>
                    </Pressable>
                    <Text accessibilityLiveRegion="polite" style={styles.miniCalendarTitle}>
                      {calendarMonth.toLocaleDateString(undefined, {
                        month: "long",
                        year: "numeric",
                      })}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Next calendar month"
                      onPress={() => changeCalendarMonth(1)}
                      style={styles.miniCalendarArrow}
                    >
                      <Text style={styles.miniCalendarArrowText}>›</Text>
                    </Pressable>
                  </View>
                  <View style={styles.miniCalendarGrid}>
                    {weekDays.map((day) => (
                      <Text key={day} style={styles.miniWeekDay}>
                        {day}
                      </Text>
                    ))}
                    {calendarDays.map((date) => {
                      const key = dateKey(date);
                      const isSelected = key === dateText;
                      const isCurrentMonth =
                        date.getMonth() === calendarMonth.getMonth();
                      const dateStart = new Date(date);
                      dateStart.setHours(0, 0, 0, 0);
                      const isPast = dateStart < todayDate;

                      return (
                        <Pressable
                          key={key}
                          accessibilityRole="button"
                          accessibilityLabel={date.toLocaleDateString(undefined, {
                            weekday: "long",
                            month: "long",
                            day: "numeric",
                            year: "numeric",
                          })}
                          accessibilityState={{
                            selected: isSelected,
                            disabled: isPast,
                          }}
                          disabled={isPast}
                          onPress={() => selectEventDate(date)}
                          style={[
                            styles.miniCalendarDay,
                            isSelected && styles.miniCalendarDaySelected,
                            !isCurrentMonth && styles.miniCalendarOutsideDay,
                            isPast && styles.miniCalendarPastDay,
                          ]}
                        >
                          <Text
                            style={[
                              styles.miniCalendarDayText,
                              isSelected && styles.miniCalendarSelectedText,
                              (!isCurrentMonth || isPast) &&
                                styles.miniCalendarMutedText,
                            ]}
                          >
                            {date.getDate()}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={styles.calendarHint}>
                    Choose a date today or later.
                  </Text>
                </View>
              )}

              <Text style={styles.fieldLabel}>Time</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: showTimePicker }}
                onPress={() => {
                  setShowTimePicker((isOpen) => !isOpen);
                  setShowDateCalendar(false);
                }}
                style={styles.pickerButton}
              >
                <Text style={styles.pickerButtonText}>
                  {getTimePickerValue().toLocaleTimeString(undefined, {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </Text>
                <Text style={styles.pickerIcon}>◷</Text>
              </Pressable>
              {showTimePicker && (
                <View style={styles.timePicker}>
                  <DateTimePicker
                    value={getTimePickerValue()}
                    mode="time"
                    display={Platform.OS === "ios" ? "spinner" : "default"}
                    onChange={handleTimeChange}
                  />
                  {Platform.OS === "ios" && (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setShowTimePicker(false)}
                      style={styles.pickerDoneButton}
                    >
                      <Text style={styles.pickerDoneText}>Done</Text>
                    </Pressable>
                  )}
                </View>
              )}

              <Text style={styles.fieldLabel}>Repeat</Text>
              <View style={styles.repeatOptions}>
                {(
                  [
                    ["none", "Does not repeat"],
                    ["weekly", "Every week"],
                    ["monthly", "Every month"],
                    ["yearly", "Every year"],
                  ] as [RepeatFrequency, string][]
                ).map(([value, label]) => (
                  <Pressable
                    key={value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: recurrence === value }}
                    onPress={() => setRecurrence(value)}
                    style={[
                      styles.repeatOption,
                      recurrence === value && styles.repeatOptionSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.repeatOptionText,
                        recurrence === value && styles.repeatOptionTextSelected,
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.fieldLabel}>Location (optional)</Text>
              <TextInput
                accessibilityLabel="Event location, optional"
                onChangeText={setLocation}
                placeholder="Where are you meeting?"
                placeholderTextColor="#84939F"
                returnKeyType="next"
                style={styles.input}
                value={location}
              />

              <Text style={styles.fieldLabel}>Estimated cost (optional)</Text>
              <TextInput
                accessibilityLabel="Estimated cost, optional"
                onChangeText={setCost}
                placeholder="e.g. $25 per person"
                placeholderTextColor="#84939F"
                returnKeyType="next"
                style={styles.input}
                value={cost}
              />

              <Text style={styles.fieldLabel}>More details (optional)</Text>
              <TextInput
                accessibilityLabel="More event details, optional"
                multiline
                onChangeText={setDetails}
                placeholder="Anything guests should know?"
                placeholderTextColor="#84939F"
                style={[styles.input, styles.detailsInput]}
                textAlignVertical="top"
                value={details}
              />

              <Text style={styles.fieldLabel}>Invite people (optional)</Text>
              <View style={styles.inviteTabs}>
                {(
                  [
                    ["friends", "My friends"],
                    ["suggested", "Suggested"],
                  ] as [InviteList, string][]
                ).map(([list, label]) => (
                  <Pressable
                    key={list}
                    accessibilityRole="button"
                    accessibilityState={{ selected: inviteList === list }}
                    onPress={() => setInviteList(list)}
                    style={[
                      styles.inviteTab,
                      inviteList === list && styles.inviteTabSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.inviteTabText,
                        inviteList === list && styles.inviteTabTextSelected,
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.inviteeSectionLabel}>
                {inviteList === "friends"
                  ? "Select friends to invite"
                  : "Select suggested profiles"}
              </Text>
              {visibleInviteProfiles.length > 0 ? (
                <View style={styles.inviteeList}>
                  {visibleInviteProfiles.map((profile) => {
                    const selected = selectedFriendIds.includes(profile.id);
                    return (
                      <Pressable
                        key={profile.id}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: selected }}
                        onPress={() => toggleFriendInvite(profile.id)}
                        style={({ pressed }) => [
                          styles.inviteeOption,
                          pressed && styles.buttonPressed,
                        ]}
                      >
                        <View
                          style={[
                            styles.inviteeCheckbox,
                            selected && styles.inviteeCheckboxSelected,
                          ]}
                        >
                          <Text
                            style={[
                              styles.inviteeCheckboxText,
                              selected && styles.inviteeCheckboxTextSelected,
                            ]}
                          >
                            {selected ? "✓" : ""}
                          </Text>
                        </View>
                        <Text style={styles.inviteeName}>{profile.name}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <View style={styles.friendPlaceholder}>
                  <Text style={styles.friendPlaceholderTitle}>
                    {inviteList === "friends"
                      ? "No friends to invite yet"
                      : "No suggested profiles available"}
                  </Text>
                  <Text style={styles.friendPlaceholderText}>
                    Add a sample friend in Social, or enter a name or email
                    address below.
                  </Text>
                </View>
              )}
              <Text style={styles.manualInviteLabel}>
                Or add names or emails (optional)
              </Text>
              <TextInput
                accessibilityLabel="People to invite, optional"
                autoCapitalize="none"
                onChangeText={setInviteesText}
                placeholder="Names or emails, separated by commas"
                placeholderTextColor="#84939F"
                style={styles.input}
                value={inviteesText}
              />
              <Text style={styles.inlineNote}>
                Invitations are preview-only. No messages are sent.
              </Text>

              {!!formMessage && (
                <Text accessibilityLiveRegion="polite" style={styles.formMessage}>
                  {formMessage}
                </Text>
              )}

              <Pressable
                accessibilityRole="button"
                onPress={saveEvent}
                style={({ pressed }) => [
                  styles.primaryButton,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={styles.primaryButtonText}>
                  {editingEvent
                    ? "Save event changes"
                    : selectedFriendIds.length || inviteesText.trim()
                      ? "Create event & invite"
                      : "Create event"}
                </Text>
              </Pressable>
              <Text style={styles.formNote}>
                Preview only: your event, calendar marker, and in-app
                notification stay in memory until the app restarts.
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.actionRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={openCreateForm}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    styles.createButton,
                    pressed && styles.buttonPressed,
                  ]}
                >
                  <Text style={styles.primaryButtonText}>＋ Create event</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: filter === "mine" }}
                  onPress={() =>
                    setFilter((current) =>
                      current === "mine" ? "upcoming" : "mine"
                    )
                  }
                  style={[
                    styles.myEventsButton,
                    filter === "mine" && styles.myEventsButtonSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.myEventsButtonText,
                      filter === "mine" && styles.myEventsButtonTextSelected,
                    ]}
                  >
                    {filter === "mine" ? "My events ✓" : "My events"}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.listHeading}>
                <Text style={styles.listTitle}>
                  {focusedEventId
                    ? "From your notification"
                    : filter === "mine"
                      ? "Created by you"
                      : "Coming up"}
                </Text>
                <Text style={styles.listHint}>
                  {visibleEvents.length}{" "}
                  {visibleEvents.length === 1 ? "event" : "events"}
                </Text>
              </View>

              {visibleEvents.length > 0 ? (
                <View style={styles.eventList}>
                  {visibleEvents.map(({ event, nextOccurrence }) => (
                    <View key={event.id} style={styles.eventCard}>
                      {!!event.photoUri && (
                        <Image
                          accessibilityLabel={`${event.title} event photo`}
                          source={{ uri: event.photoUri }}
                          style={styles.eventPhoto}
                        />
                      )}
                      <View style={styles.eventRow}>
                        <View style={styles.eventDatePill}>
                          <Text style={styles.eventDateText}>
                            {new Date(nextOccurrence ?? event.startsAt).getDate()}
                          </Text>
                          <Text style={styles.eventMonthText}>
                            {new Date(nextOccurrence ?? event.startsAt).toLocaleDateString(
                              undefined,
                              { month: "short" }
                            )}
                          </Text>
                        </View>
                        <View style={styles.eventCopy}>
                          <Text style={styles.eventTitle}>{event.title}</Text>
                          <Text style={styles.eventTime}>
                            {formatEventDate(nextOccurrence ?? event.startsAt)}
                          </Text>
                          {!!event.location && (
                            <Text style={styles.eventDetail}>
                              {event.location}
                            </Text>
                          )}
                          {!!event.cost && (
                            <Text style={styles.eventDetail}>
                              Estimated cost: {event.cost}
                            </Text>
                          )}
                          {!!event.details && (
                            <Text style={styles.eventDetail}>
                              {event.details}
                            </Text>
                          )}
                          {event.recurrence !== "none" && (
                            <Text style={styles.eventDetail}>
                              Repeats{" "}
                              {event.recurrence === "weekly"
                                ? "every week"
                                : event.recurrence === "monthly"
                                  ? "every month"
                                  : "every year"}
                            </Text>
                          )}
                          {event.invitees.length > 0 && (
                            <Text style={styles.eventDetail}>
                              Invited: {event.invitees.slice(0, 2).join(", ")}
                              {event.invitees.length > 2
                                ? `, +${event.invitees.length - 2} more`
                                : ""}
                            </Text>
                          )}
                          {event.createdById === activeProfileId ? (
                            <>
                              <Text style={styles.createdLabel}>MY EVENT</Text>
                              <Pressable
                                accessibilityLabel={`Delete ${event.title}`}
                                accessibilityRole="button"
                                onPress={() => confirmDeleteEvent(event)}
                                style={({ pressed }) => [
                                  styles.deleteEventButton,
                                  pressed && styles.buttonPressed,
                                ]}
                              >
                                <Text style={styles.deleteEventButtonText}>
                                  Delete event
                                </Text>
                              </Pressable>
                            </>
                          ) : (
                            <>
                              <View style={styles.eventNameRow}>
                                <Text style={styles.eventDetail}>
                                  Invited by{" "}
                                </Text>
                                <ProfileNameLink
                                  name={event.createdByName}
                                  onOpenProfile={onOpenProfile}
                                  profileId={event.createdById}
                                  textStyle={styles.eventDetailProfileName}
                                />
                              </View>
                              <Text style={styles.createdLabel}>
                                {event.responses[activeProfileId] === "accepted"
                                  ? "ACCEPTED"
                                  : event.responses[activeProfileId] ===
                                      "declined"
                                    ? "DECLINED"
                                    : "INVITATION"}
                              </Text>
                              <View style={styles.rsvpActions}>
                                <Pressable
                                  accessibilityRole="button"
                                  accessibilityLabel={`Accept invitation to ${event.title}`}
                                  onPress={() =>
                                    onRespondToInvite(event.id, "accepted")
                                  }
                                  style={({ pressed }) => [
                                    styles.acceptInviteButton,
                                    pressed && styles.buttonPressed,
                                  ]}
                                >
                                  <Text style={styles.acceptInviteText}>
                                    {event.responses[activeProfileId] ===
                                    "accepted"
                                      ? "Going ✓"
                                      : "Accept invite"}
                                  </Text>
                                </Pressable>
                                <Pressable
                                  accessibilityRole="button"
                                  accessibilityLabel={`Decline invitation to ${event.title}`}
                                  onPress={() =>
                                    onRespondToInvite(event.id, "declined")
                                  }
                                  style={({ pressed }) => [
                                    styles.declineInviteButton,
                                    pressed && styles.buttonPressed,
                                  ]}
                                >
                                  <Text style={styles.declineInviteText}>
                                    Decline
                                  </Text>
                                </Pressable>
                              </View>
                            </>
                          )}
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`View details for ${event.title}`}
                            onPress={() => onOpenEvent(event.id)}
                            style={({ pressed }) => [
                              styles.viewEventButton,
                              pressed && styles.buttonPressed,
                            ]}
                          >
                            <Text style={styles.viewEventButtonText}>
                              View event details →
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <View style={styles.emptyCard}>
                  <View style={styles.emptyIcon}>
                    <Text style={styles.emptyIconText}>
                      {filter === "mine" ? "＋" : "♡"}
                    </Text>
                  </View>
                  <Text style={styles.emptyTitle}>
                    {filter === "mine"
                      ? "Your events will appear here"
                      : "Nothing planned just yet"}
                  </Text>
                  <Text style={styles.emptyDescription}>
                    {filter === "mine"
                      ? "Create an event and it will show up in this list."
                      : "Events you create or are invited to will be sorted here by date."}
                  </Text>
                </View>
              )}
              {visibleAvailabilityRequests.length > 0 && (
                <>
                  <View style={styles.listHeading}>
                    <Text style={styles.listTitle}>Date polls</Text>
                    <Text style={styles.listHint}>
                      {visibleAvailabilityRequests.length}{" "}
                      {visibleAvailabilityRequests.length === 1
                        ? "request"
                        : "requests"}
                    </Text>
                  </View>
                  <View style={styles.eventList}>
                    {visibleAvailabilityRequests.map((request) => {
                      const isCreator =
                        request.createdById === activeProfileId;
                      const dates = getPollDates(
                        request.startDate,
                        request.endDate
                      );
                      const responsesReceived = Object.values(
                        request.responses
                      ).filter((response) =>
                        Object.values(response).some(
                          (dayResponse) =>
                            (dayResponse.morning !== undefined &&
                              dayResponse.morning !== "unset") ||
                            (dayResponse.afternoon !== undefined &&
                              dayResponse.afternoon !== "unset") ||
                            Boolean(dayResponse.note?.trim())
                        )
                      )
                        .length;
                      const { dateGroups, hasResponses } =
                        getBestPollDates(request);

                      return (
                        <View
                          key={request.id}
                          style={styles.availabilityRequestCard}
                        >
                          <Text style={styles.eventTitle}>{request.title}</Text>
                          <Text style={styles.eventDetail}>
                            {formatPollDate(request.startDate)} –{" "}
                            {formatPollDate(request.endDate)}
                          </Text>
                          {isCreator ? (
                            <View style={styles.eventNameRow}>
                              <Text style={styles.eventDetail}>Asked: </Text>
                              {request.inviteeIds.map((profileId, index) => (
                                <View
                                  key={profileId}
                                  style={styles.eventNameItem}
                                >
                                  <ProfileNameLink
                                    name={request.invitees[index] ?? profileId}
                                    onOpenProfile={onOpenProfile}
                                    profileId={profileId}
                                    textStyle={styles.eventDetailProfileName}
                                  />
                                  {index < request.inviteeIds.length - 1 && (
                                    <Text style={styles.eventDetail}>, </Text>
                                  )}
                                </View>
                              ))}
                            </View>
                          ) : (
                            <View style={styles.eventNameRow}>
                              <Text style={styles.eventDetail}>
                                Asked by{" "}
                              </Text>
                              <ProfileNameLink
                                name={request.createdByName}
                                onOpenProfile={onOpenProfile}
                                profileId={request.createdById}
                                textStyle={styles.eventDetailProfileName}
                              />
                            </View>
                          )}
                          <Text style={styles.pollHint}>
                            {isCreator
                              ? `${responsesReceived} of ${request.inviteeIds.length} people responded`
                              : `${dates.length} days to choose from`}
                          </Text>
                          {isCreator && (
                            <View style={styles.bestDaysSection}>
                              <Text style={styles.bestDaysHeading}>
                                Top 3 best days
                              </Text>
                              {hasResponses ? (
                                dateGroups.map((group, index) => (
                                  <Pressable
                                    key={`${request.id}-${group.score}`}
                                    accessibilityRole="button"
                                    accessibilityLabel={
                                      group.dates.length > 1
                                        ? `View ${group.dates.length} tied best dates`
                                        : `View availability for ${formatPollDate(group.dates[0])}`
                                    }
                                    onPress={() => {
                                      if (group.dates.length > 1) {
                                        setBestDateGroupPopup({
                                          requestId: request.id,
                                          requestTitle: request.title,
                                          dates: group.dates,
                                        });
                                      } else {
                                        onOpenAvailabilityRequest(
                                          request.id,
                                          group.dates[0]
                                        );
                                      }
                                    }}
                                    style={({ pressed }) => [
                                      styles.bestDayRow,
                                      pressed && styles.buttonPressed,
                                    ]}
                                  >
                                    <View style={styles.bestDayRank}>
                                      <Text style={styles.bestDayRankText}>
                                        {index + 1}
                                      </Text>
                                    </View>
                                    <Text style={styles.bestDayDate}>
                                      {group.dates.length > 1
                                        ? `${group.dates.length} equally matched dates · View`
                                        : formatPollDate(group.dates[0])}
                                    </Text>
                                  </Pressable>
                                ))
                              ) : (
                                <Text style={styles.pollHint}>
                                  Waiting for availability responses.
                                </Text>
                              )}
                            </View>
                          )}
                          <Pressable
                            accessibilityRole="button"
                            onPress={() =>
                              onOpenAvailabilityRequest(request.id)
                            }
                            style={({ pressed }) => [
                              isCreator
                                ? styles.compactPollCalendarButton
                                : styles.openPollCalendarButton,
                              pressed && styles.buttonPressed,
                            ]}
                          >
                            <Text style={styles.openPollCalendarButtonText}>
                              {isCreator
                                ? "Full calendar"
                                : "Open availability calendar"}
                            </Text>
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>
                </>
              )}
              <Text style={styles.previewNote}>
                Events are a preview and aren’t saved or shared yet.
              </Text>
            </>
          )}
        </ScrollView>
        {!showCreateForm && !showAvailabilityForm && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Find a date by asking people for availability"
            onPress={openAvailabilityForm}
            style={({ pressed }) => [
              styles.floatingAvailabilityButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.floatingAvailabilityIcon}>◷</Text>
            <Text style={styles.floatingAvailabilityText}>Find a date</Text>
          </Pressable>
        )}
      </KeyboardAvoidingView>
      <Modal
        animationType="fade"
        onRequestClose={() => setBestDateGroupPopup(null)}
        transparent
        visible={bestDateGroupPopup !== null}
      >
        <View style={styles.bestDatesModalRoot}>
          <Pressable
            accessibilityLabel="Close tied dates"
            accessibilityRole="button"
            onPress={() => setBestDateGroupPopup(null)}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.bestDatesModalCard}>
            <Text style={styles.bestDatesModalTitle}>
              {bestDateGroupPopup?.requestTitle}
            </Text>
            <Text style={styles.bestDatesModalDescription}>
              These dates are equally matched. Tap a date to see everyone’s
              availability.
            </Text>
            <ScrollView
              contentContainerStyle={styles.bestDatesModalList}
              style={styles.bestDatesModalScroll}
            >
              {bestDateGroupPopup?.dates.map((date) => (
                <Pressable
                  key={date}
                  accessibilityRole="button"
                  accessibilityLabel={`View availability for ${formatPollDate(date)}`}
                  onPress={() => {
                    if (!bestDateGroupPopup) return;
                    const { requestId } = bestDateGroupPopup;
                    setBestDateGroupPopup(null);
                    onOpenAvailabilityRequest(requestId, date);
                  }}
                  style={styles.bestDateOption}
                >
                  <Text style={styles.bestDateOptionText}>
                    {formatPollDate(date)}
                  </Text>
                  <Text style={styles.bestDateOptionHint}>
                    See availability →
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable
              accessibilityRole="button"
              onPress={() => setBestDateGroupPopup(null)}
              style={styles.bestDatesCloseButton}
            >
              <Text style={styles.bestDatesCloseText}>Close</Text>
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
  keyboardArea: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    padding: 22,
    paddingTop: 26,
    paddingBottom: 112,
  },
  backButton: {
    alignSelf: "flex-start",
    minHeight: 42,
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#087E79",
    borderRadius: 22,
    paddingHorizontal: 15,
    marginBottom: 18,
  },
  backButtonText: {
    color: "#087E79",
    fontSize: 14,
    fontWeight: "700",
  },
  brandPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#D5F7F0",
    borderRadius: 24,
    paddingHorizontal: 15,
    paddingVertical: 9,
    marginBottom: 22,
  },
  brandDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#16B8AA",
  },
  brandName: {
    color: "#087E79",
    fontSize: 16,
    fontWeight: "700",
  },
  profileContext: {
    color: "#5B7184",
    fontSize: 12,
    fontWeight: "700",
    marginTop: -7,
    marginBottom: 8,
  },
  eyebrow: {
    color: "#087E79",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.4,
    marginBottom: 7,
  },
  title: {
    color: "#263D52",
    fontSize: 31,
    fontWeight: "800",
  },
  subtitle: {
    color: "#355965",
    fontSize: 15,
    lineHeight: 22,
    marginTop: 7,
    marginBottom: 18,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 22,
  },
  primaryButton: {
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#087E79",
    borderRadius: 19,
    paddingHorizontal: 17,
  },
  createButton: {
    flex: 1,
  },
  floatingAvailabilityButton: {
    position: "absolute",
    right: 22,
    bottom: Platform.OS === "android" ? 72 : 20,
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#C21868",
    borderRadius: 28,
    paddingHorizontal: 19,
    shadowColor: "#4F1733",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 6,
  },
  floatingAvailabilityIcon: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "800",
  },
  floatingAvailabilityText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
  myEventsButton: {
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2539A",
    borderRadius: 19,
    paddingHorizontal: 15,
  },
  myEventsButtonSelected: {
    backgroundColor: "#FFE1EF",
  },
  myEventsButtonText: {
    color: "#C21868",
    fontSize: 14,
    fontWeight: "800",
  },
  myEventsButtonTextSelected: {
    color: "#A41458",
  },
  pickerButton: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FBF9FC",
    borderWidth: 1,
    borderColor: "#E8DDEB",
    borderRadius: 16,
    paddingHorizontal: 14,
    marginBottom: 15,
  },
  pickerButtonText: {
    color: "#263D52",
    fontSize: 15,
    fontWeight: "600",
  },
  pickerPlaceholder: {
    color: "#84939F",
    fontWeight: "400",
  },
  pickerIcon: {
    color: "#087E79",
    fontSize: 21,
    fontWeight: "700",
  },
  miniCalendar: {
    backgroundColor: "#FFFAFD",
    borderWidth: 1,
    borderColor: "#F0BED6",
    borderRadius: 20,
    padding: 12,
    marginTop: -7,
    marginBottom: 17,
  },
  miniCalendarHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  miniCalendarArrow: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#D5F7F0",
    borderRadius: 19,
  },
  miniCalendarArrowText: {
    color: "#087E79",
    fontSize: 24,
    fontWeight: "700",
  },
  miniCalendarTitle: {
    color: "#263D52",
    fontSize: 15,
    fontWeight: "800",
  },
  miniCalendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 4,
  },
  miniWeekDay: {
    width: "13%",
    color: "#5B7184",
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
    paddingVertical: 6,
  },
  miniCalendarDay: {
    width: "13%",
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 17,
  },
  miniCalendarDaySelected: {
    backgroundColor: "#16B8AA",
  },
  miniCalendarOutsideDay: {
    opacity: 0.55,
  },
  miniCalendarPastDay: {
    backgroundColor: "#F0F0F0",
  },
  miniCalendarDayText: {
    color: "#34475A",
    fontSize: 13,
    fontWeight: "600",
  },
  miniCalendarSelectedText: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
  miniCalendarMutedText: {
    color: "#87959D",
  },
  calendarHint: {
    color: "#5B7184",
    fontSize: 12,
    textAlign: "center",
    marginTop: 8,
  },
  timePicker: {
    alignItems: "center",
    backgroundColor: "#FFFAFD",
    borderWidth: 1,
    borderColor: "#F0BED6",
    borderRadius: 20,
    padding: 8,
    marginTop: -7,
    marginBottom: 17,
  },
  pickerDoneButton: {
    minWidth: 90,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#D5F7F0",
    borderRadius: 20,
  },
  pickerDoneText: {
    color: "#087E79",
    fontSize: 14,
    fontWeight: "800",
  },
  inviteTabs: {
    flexDirection: "row",
    backgroundColor: "#F6F1F8",
    borderRadius: 18,
    padding: 4,
    marginBottom: 10,
  },
  inviteTab: {
    flex: 1,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
  },
  inviteTabSelected: {
    backgroundColor: "#FFE1EF",
  },
  inviteTabText: {
    color: "#65798A",
    fontSize: 13,
    fontWeight: "600",
  },
  inviteTabTextSelected: {
    color: "#A41458",
    fontWeight: "800",
  },
  inviteeSectionLabel: {
    color: "#34475A",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 5,
  },
  inviteeList: {
    marginBottom: 13,
  },
  inviteeOption: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#E8DDEB",
  },
  inviteeCheckbox: {
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#AFC2C9",
    borderRadius: 7,
    marginRight: 10,
  },
  inviteeCheckboxSelected: {
    backgroundColor: "#087E79",
    borderColor: "#087E79",
  },
  inviteeCheckboxText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
  inviteeCheckboxTextSelected: {
    color: "#FFFFFF",
  },
  inviteeName: {
    flex: 1,
    color: "#263D52",
    fontSize: 14,
    fontWeight: "600",
  },
  friendPlaceholder: {
    backgroundColor: "#FBF9FC",
    borderWidth: 1,
    borderColor: "#E8DDEB",
    borderRadius: 16,
    padding: 13,
    marginBottom: 12,
  },
  friendPlaceholderTitle: {
    color: "#34475A",
    fontSize: 13,
    fontWeight: "700",
  },
  friendPlaceholderText: {
    color: "#5B7184",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
  },
  manualInviteLabel: {
    color: "#34475A",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 7,
  },
  inlineNote: {
    color: "#5B7184",
    fontSize: 12,
    lineHeight: 17,
    marginTop: -8,
    marginBottom: 14,
  },
  listHeading: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: 11,
  },
  listTitle: {
    color: "#263D52",
    fontSize: 19,
    fontWeight: "800",
  },
  listHint: {
    color: "#54747B",
    fontSize: 13,
  },
  eventList: {
    gap: 11,
  },
  eventCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 23,
    borderWidth: 1,
    borderColor: "#F0BED6",
    padding: 14,
    shadowColor: "#C8789A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.09,
    shadowRadius: 8,
    elevation: 2,
  },
  availabilityRequestCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 23,
    borderWidth: 1,
    borderColor: "#B7EAE1",
    padding: 15,
    gap: 8,
    shadowColor: "#3A9D91",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  bestDaysSection: {
    gap: 7,
    marginTop: 3,
  },
  bestDaysHeading: {
    color: "#34475A",
    fontSize: 13,
    fontWeight: "800",
  },
  bestDayRow: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  bestDayRank: {
    width: 23,
    height: 23,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#D5F7F0",
    borderRadius: 12,
  },
  bestDayRankText: {
    color: "#087E79",
    fontSize: 11,
    fontWeight: "800",
  },
  bestDayDate: {
    color: "#263D52",
    fontSize: 13,
    fontWeight: "700",
  },
  bestDatesModalRoot: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
    backgroundColor: "rgba(25, 38, 48, 0.4)",
  },
  bestDatesModalCard: {
    maxHeight: "80%",
    backgroundColor: "#FFF5FA",
    borderRadius: 22,
    padding: 18,
    gap: 12,
  },
  bestDatesModalTitle: {
    color: "#263D52",
    fontSize: 19,
    fontWeight: "900",
  },
  bestDatesModalDescription: {
    color: "#718294",
    fontSize: 13,
    lineHeight: 19,
  },
  bestDatesModalScroll: {
    flexGrow: 0,
    maxHeight: 340,
  },
  bestDatesModalList: {
    gap: 8,
  },
  bestDateOption: {
    minHeight: 45,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    backgroundColor: "#FFFFFF",
    borderRadius: 13,
    paddingHorizontal: 12,
  },
  bestDateOptionText: {
    color: "#263D52",
    fontSize: 13,
    fontWeight: "800",
  },
  bestDateOptionHint: {
    color: "#087E79",
    fontSize: 11,
    fontWeight: "800",
  },
  bestDatesCloseButton: {
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "#D5F7F0",
  },
  bestDatesCloseText: {
    color: "#087E79",
    fontSize: 12,
    fontWeight: "900",
  },
  pollHint: {
    color: "#5B7184",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },
  openPollCalendarButton: {
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#D5F7F0",
    borderWidth: 1,
    borderColor: "#16B8AA",
    borderRadius: 15,
    paddingHorizontal: 12,
    marginTop: 4,
  },
  compactPollCalendarButton: {
    minHeight: 32,
    alignSelf: "flex-end",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F1FAF8",
    borderWidth: 1,
    borderColor: "#B7EAE1",
    borderRadius: 13,
    paddingHorizontal: 11,
    marginTop: 2,
  },
  openPollCalendarButtonText: {
    color: "#087E79",
    fontSize: 13,
    fontWeight: "800",
  },
  eventPhoto: {
    width: "100%",
    height: 150,
    borderRadius: 17,
    marginBottom: 13,
  },
  eventRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  eventDatePill: {
    width: 52,
    minHeight: 58,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFE1EF",
    borderRadius: 17,
    marginRight: 13,
  },
  eventDateText: {
    color: "#A41458",
    fontSize: 20,
    fontWeight: "800",
  },
  eventMonthText: {
    color: "#A41458",
    fontSize: 12,
    fontWeight: "700",
  },
  eventCopy: {
    flex: 1,
  },
  eventTitle: {
    color: "#263D52",
    fontSize: 16,
    fontWeight: "800",
  },
  eventTime: {
    color: "#087E79",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 4,
  },
  eventDetail: {
    color: "#5B7184",
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  eventDetailProfileName: {
    color: "#087E79",
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
  },
  eventNameRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    marginTop: 4,
  },
  eventNameItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  createdLabel: {
    alignSelf: "flex-start",
    color: "#A41458",
    backgroundColor: "#FFE1EF",
    overflow: "hidden",
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 4,
    fontSize: 11,
    fontWeight: "700",
    marginTop: 8,
  },
  deleteEventButton: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
    backgroundColor: "#FFF0F6",
    borderWidth: 1,
    borderColor: "#F0BED6",
    borderRadius: 13,
    paddingHorizontal: 12,
    marginTop: 9,
  },
  deleteEventButtonText: {
    color: "#C21868",
    fontSize: 12,
    fontWeight: "800",
  },
  viewEventButton: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
    backgroundColor: "#D5F7F0",
    borderWidth: 1,
    borderColor: "#B7EAE1",
    borderRadius: 13,
    paddingHorizontal: 12,
    marginTop: 9,
  },
  viewEventButtonText: {
    color: "#087E79",
    fontSize: 12,
    fontWeight: "800",
  },
  rsvpActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 9,
  },
  acceptInviteButton: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#087E79",
    borderRadius: 13,
    paddingHorizontal: 12,
  },
  acceptInviteText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
  declineInviteButton: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FBF9FC",
    borderWidth: 1,
    borderColor: "#E8DDEB",
    borderRadius: 13,
    paddingHorizontal: 12,
  },
  declineInviteText: {
    color: "#A41458",
    fontSize: 12,
    fontWeight: "700",
  },
  emptyCard: {
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 26,
    borderWidth: 1,
    borderColor: "#F0BED6",
    padding: 24,
    marginTop: 3,
    shadowColor: "#C8789A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.09,
    shadowRadius: 8,
    elevation: 2,
  },
  emptyIcon: {
    width: 58,
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFE1EF",
    borderRadius: 22,
    marginBottom: 13,
  },
  emptyIconText: {
    color: "#C21868",
    fontSize: 27,
    fontWeight: "700",
  },
  emptyTitle: {
    color: "#263D52",
    fontSize: 17,
    fontWeight: "800",
    textAlign: "center",
  },
  emptyDescription: {
    color: "#5B7184",
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 7,
  },
  formCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 25,
    borderWidth: 1,
    borderColor: "#F0BED6",
    padding: 17,
    shadowColor: "#C8789A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.09,
    shadowRadius: 8,
    elevation: 2,
  },
  photoButton: {
    minHeight: 82,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF0F7",
    borderWidth: 1,
    borderColor: "#E2539A",
    borderStyle: "dashed",
    borderRadius: 17,
    marginBottom: 17,
  },
  photoButtonText: {
    color: "#A41458",
    fontSize: 14,
    fontWeight: "700",
  },
  photoPreviewContainer: {
    marginBottom: 17,
  },
  photoPreview: {
    width: "100%",
    height: 170,
    borderRadius: 18,
  },
  removePhotoButton: {
    alignSelf: "flex-start",
    paddingVertical: 8,
  },
  removePhotoText: {
    color: "#B81362",
    fontSize: 13,
    fontWeight: "700",
  },
  fieldLabel: {
    color: "#34475A",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 7,
  },
  input: {
    minHeight: 48,
    backgroundColor: "#FBF9FC",
    borderWidth: 1,
    borderColor: "#E8DDEB",
    borderRadius: 15,
    paddingHorizontal: 13,
    color: "#263D52",
    fontSize: 15,
    marginBottom: 15,
  },
  detailsInput: {
    minHeight: 82,
    paddingTop: 12,
  },
  repeatOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 17,
  },
  repeatOption: {
    minHeight: 39,
    justifyContent: "center",
    backgroundColor: "#FBF9FC",
    borderWidth: 1,
    borderColor: "#E8DDEB",
    borderRadius: 18,
    paddingHorizontal: 12,
  },
  repeatOptionSelected: {
    backgroundColor: "#D5F7F0",
    borderColor: "#16B8AA",
  },
  repeatOptionText: {
    color: "#5B7184",
    fontSize: 12,
    fontWeight: "600",
  },
  repeatOptionTextSelected: {
    color: "#087E79",
    fontWeight: "800",
  },
  formMessage: {
    color: "#B81362",
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  formNote: {
    color: "#5B7184",
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 12,
  },
  buttonPressed: {
    opacity: 0.78,
  },
  previewNote: {
    color: "#355965",
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 19,
  },
});
