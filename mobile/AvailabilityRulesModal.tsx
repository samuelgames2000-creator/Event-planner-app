import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { dateKey, parseDateKey } from "./calendarUtils";
import type {
  AvailabilityRule,
  AvailabilityRuleFrequency,
  AvailabilityRulePart,
  AvailabilityRuleStatus,
} from "./availabilityRules";
import {
  ThemedPressable as Pressable,
  ThemedText as Text,
  ThemedTextInput as TextInput,
  ThemedView as View,
} from "./Theme";

type AvailabilityRulesModalProps = {
  visible: boolean;
  rules: AvailabilityRule[];
  onClose: () => void;
  onSave: (rule: AvailabilityRule) => void;
  onDelete: (ruleId: string) => void;
};

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const statuses: { value: AvailabilityRuleStatus; label: string }[] = [
  { value: "available", label: "Available" },
  { value: "unavailable", label: "Unavailable" },
  { value: "tbc", label: "Maybe" },
];
const parts: { value: AvailabilityRulePart; label: string }[] = [
  { value: "whole-day", label: "Whole day" },
  { value: "morning", label: "Morning" },
  { value: "afternoon", label: "Afternoon" },
];

function getDefaultDates() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setMonth(end.getMonth() + 2);
  return { start, end };
}

function formatDate(date: Date) {
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatRuleDate(value: string) {
  const parsed = parseDateKey(value);
  return parsed ? formatDate(parsed) : value;
}

export default function AvailabilityRulesModal({
  visible,
  rules,
  onClose,
  onSave,
  onDelete,
}: AvailabilityRulesModalProps) {
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>([
    1, 2, 3, 4, 5,
  ]);
  const [frequency, setFrequency] =
    useState<AvailabilityRuleFrequency>("weekly");
  const [status, setStatus] =
    useState<AvailabilityRuleStatus>("unavailable");
  const [part, setPart] =
    useState<AvailabilityRulePart>("whole-day");
  const [indefinite, setIndefinite] = useState(false);
  const [startDate, setStartDate] = useState(getDefaultDates().start);
  const [endDate, setEndDate] = useState(getDefaultDates().end);
  const [datePicker, setDatePicker] = useState<"start" | "end" | null>(null);
  const [formMessage, setFormMessage] = useState("");

  function closeModal() {
    setDatePicker(null);
    setIsEditing(false);
    setEditingRuleId(null);
    setFormMessage("");
    onClose();
  }

  function beginNewRule() {
    const defaults = getDefaultDates();
    setEditingRuleId(null);
    setName("");
    setNote("");
    setSelectedWeekdays([1, 2, 3, 4, 5]);
    setFrequency("weekly");
    setStatus("unavailable");
    setPart("whole-day");
    setIndefinite(false);
    setStartDate(defaults.start);
    setEndDate(defaults.end);
    setFormMessage("");
    setDatePicker(null);
    setIsEditing(true);
  }

  function beginEditRule(rule: AvailabilityRule) {
    const defaults = getDefaultDates();
    setEditingRuleId(rule.id);
    setName(rule.name);
    setNote(rule.note);
    setSelectedWeekdays(rule.weekdays);
    setFrequency(rule.frequency);
    setStatus(rule.status);
    setPart(rule.part);
    setIndefinite(rule.endDate === null);
    setStartDate(parseDateKey(rule.startDate) ?? defaults.start);
    setEndDate(
      parseDateKey(rule.endDate ?? "") ??
        parseDateKey(rule.startDate) ??
        defaults.end
    );
    setFormMessage("");
    setDatePicker(null);
    setIsEditing(true);
  }

  function toggleWeekday(day: number) {
    setSelectedWeekdays((currentDays) =>
      currentDays.includes(day)
        ? currentDays.filter((currentDay) => currentDay !== day)
        : [...currentDays, day].sort((first, second) => first - second)
    );
    setFormMessage("");
  }

  function handleDateChange(
    event: { type: string },
    value: Date | undefined,
    target: "start" | "end"
  ) {
    setDatePicker(null);
    if (event.type !== "set" || !value) return;
    value.setHours(0, 0, 0, 0);
    if (target === "start") {
      setStartDate(value);
      setEndDate((currentEnd) =>
        currentEnd < value ? new Date(value) : currentEnd
      );
    } else {
      setEndDate(value);
    }
    setFormMessage("");
  }

  function saveRule() {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormMessage("Add a name for this schedule.");
      return;
    }
    if (selectedWeekdays.length === 0) {
      setFormMessage("Choose at least one weekday.");
      return;
    }
    if (!indefinite && endDate < startDate) {
      setFormMessage("The end date must be on or after the start date.");
      return;
    }

    onSave({
      id: editingRuleId ?? `availability-rule-${Date.now()}`,
      name: trimmedName,
      note: note.trim(),
      weekdays: selectedWeekdays,
      frequency,
      status,
      part,
      startDate: dateKey(startDate),
      endDate: indefinite ? null : dateKey(endDate),
    });
    setIsEditing(false);
    setEditingRuleId(null);
    setFormMessage("");
  }

  function confirmDelete(rule: AvailabilityRule) {
    Alert.alert(
      "Delete schedule?",
      `Remove “${rule.name}” and its recurring availability?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => onDelete(rule.id),
        },
      ]
    );
  }

  function renderChoiceButtons<T extends string>(
    choices: { value: T; label: string }[],
    value: T,
    onChange: (choice: T) => void
  ) {
    return (
      <View style={styles.choiceRow}>
        {choices.map((choice) => (
          <Pressable
            key={choice.value}
            accessibilityRole="button"
            accessibilityState={{ selected: choice.value === value }}
            onPress={() => {
              onChange(choice.value);
              setFormMessage("");
            }}
            style={[
              styles.choiceButton,
              choice.value === value && styles.choiceButtonSelected,
            ]}
          >
            <Text
              style={[
                styles.choiceText,
                choice.value === value && styles.choiceTextSelected,
              ]}
            >
              {choice.label}
            </Text>
          </Pressable>
        ))}
      </View>
    );
  }

  return (
    <Modal
      animationType="fade"
      onRequestClose={closeModal}
      transparent
      visible={visible}
    >
      <View style={styles.modalRoot}>
        <Pressable
          accessibilityLabel="Close recurring schedules"
          accessibilityRole="button"
          onPress={closeModal}
          style={StyleSheet.absoluteFill}
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.keyboardArea}
        >
          <View style={styles.modalCard}>
            <View style={styles.header}>
              {isEditing ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setIsEditing(false);
                    setFormMessage("");
                  }}
                  style={styles.backButton}
                >
                  <Text style={styles.backButtonText}>‹ Schedules</Text>
                </Pressable>
              ) : (
                <View style={styles.headerCopy}>
                  <Text style={styles.title}>Recurring schedules</Text>
                  <Text style={styles.subtitle}>
                    Rules automatically fill your calendar.
                  </Text>
                </View>
              )}
              <Pressable
                accessibilityLabel="Close recurring schedules"
                accessibilityRole="button"
                onPress={closeModal}
                style={styles.closeButton}
              >
                <Text style={styles.closeButtonText}>×</Text>
              </Pressable>
            </View>

            {isEditing ? (
              <ScrollView
                contentContainerStyle={styles.formContent}
                keyboardShouldPersistTaps="handled"
                style={styles.formScroll}
              >
                <Text style={styles.fieldLabel}>Schedule name</Text>
                <TextInput
                  accessibilityLabel="Schedule name"
                  onChangeText={setName}
                  placeholder="e.g. Work"
                  placeholderTextColor="#84939F"
                  style={styles.input}
                  value={name}
                />

                <Text style={styles.fieldLabel}>Availability</Text>
                {renderChoiceButtons(statuses, status, setStatus)}

                <Text style={styles.fieldLabel}>Time</Text>
                {renderChoiceButtons(parts, part, setPart)}

                <Text style={styles.fieldLabel}>Repeat on</Text>
                <View style={styles.weekdayRow}>
                  {weekdays.map((weekday, index) => {
                    const selected = selectedWeekdays.includes(index);
                    return (
                      <Pressable
                        key={weekday}
                        accessibilityRole="button"
                        accessibilityLabel={`${weekday}${selected ? " selected" : ""}`}
                        accessibilityState={{ selected }}
                        onPress={() => toggleWeekday(index)}
                        style={[
                          styles.weekdayButton,
                          selected && styles.weekdayButtonSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.weekdayText,
                            selected && styles.weekdayTextSelected,
                          ]}
                        >
                          {weekday.slice(0, 1)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.fieldLabel}>Pattern</Text>
                {renderChoiceButtons(
                  [
                    { value: "weekly" as const, label: "Weekly" },
                    { value: "monthly" as const, label: "Monthly" },
                  ],
                  frequency,
                  setFrequency
                )}
                <Text style={styles.helperText}>
                  {frequency === "weekly"
                    ? "Repeats on these weekdays every week."
                    : "Repeats on these weekdays each month while the rule is active."}
                </Text>

                <Text style={styles.fieldLabel}>Starts</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setDatePicker("start")}
                  style={styles.dateButton}
                >
                  <Text style={styles.dateButtonText}>
                    {formatDate(startDate)}
                  </Text>
                  <Text style={styles.dateButtonIcon}>▦</Text>
                </Pressable>
                {datePicker === "start" && (
                  <DateTimePicker
                    display={Platform.OS === "ios" ? "spinner" : "default"}
                    mode="date"
                    onChange={(event, value) =>
                      handleDateChange(event, value, "start")
                    }
                    value={startDate}
                  />
                )}

                <View style={styles.durationRow}>
                  <View style={styles.durationCopy}>
                    <Text style={styles.durationTitle}>
                      Repeat indefinitely
                    </Text>
                    <Text style={styles.helperText}>
                      Otherwise, choose an end date.
                    </Text>
                  </View>
                  <Switch
                    accessibilityLabel="Repeat indefinitely"
                    onValueChange={setIndefinite}
                    value={indefinite}
                    trackColor={{ false: "#CBD5E1", true: "#087E79" }}
                  />
                </View>
                {!indefinite && (
                  <>
                    <Text style={styles.fieldLabel}>Ends</Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setDatePicker("end")}
                      style={styles.dateButton}
                    >
                      <Text style={styles.dateButtonText}>
                        {formatDate(endDate)}
                      </Text>
                      <Text style={styles.dateButtonIcon}>▦</Text>
                    </Pressable>
                    {datePicker === "end" && (
                      <DateTimePicker
                        display={Platform.OS === "ios" ? "spinner" : "default"}
                        minimumDate={startDate}
                        mode="date"
                        onChange={(event, value) =>
                          handleDateChange(event, value, "end")
                        }
                        value={endDate}
                      />
                    )}
                  </>
                )}

                <Text style={styles.fieldLabel}>Note (optional)</Text>
                <TextInput
                  accessibilityLabel="Schedule note"
                  multiline
                  onChangeText={setNote}
                  placeholder="e.g. Work from home"
                  placeholderTextColor="#84939F"
                  style={[styles.input, styles.noteInput]}
                  textAlignVertical="top"
                  value={note}
                />
                {!!formMessage && (
                  <Text accessibilityLiveRegion="polite" style={styles.error}>
                    {formMessage}
                  </Text>
                )}
                <Pressable
                  accessibilityRole="button"
                  onPress={saveRule}
                  style={styles.saveButton}
                >
                  <Text style={styles.saveButtonText}>
                    {editingRuleId ? "Save changes" : "Add schedule"}
                  </Text>
                </Pressable>
              </ScrollView>
            ) : (
              <>
                <ScrollView
                  contentContainerStyle={styles.ruleList}
                  style={styles.ruleScroll}
                >
                  {rules.length ? (
                    rules.map((rule) => (
                      <View key={rule.id} style={styles.ruleCard}>
                        <View style={styles.ruleCopy}>
                          <Text style={styles.ruleName}>{rule.name}</Text>
                          <Text style={styles.ruleDetails}>
                            {statuses.find((item) => item.value === rule.status)
                              ?.label ?? rule.status}{" "}
                            ·{" "}
                            {parts.find((item) => item.value === rule.part)
                              ?.label ?? rule.part}{" "}
                            ·{" "}
                            {rule.frequency === "weekly"
                              ? "Weekly"
                              : "Monthly"}
                          </Text>
                          <Text style={styles.ruleDetails}>
                            {rule.weekdays.map((day) => weekdays[day]).join(", ")}{" "}
                            · {formatRuleDate(rule.startDate)} –{" "}
                            {rule.endDate
                              ? formatRuleDate(rule.endDate)
                              : "Indefinitely"}
                          </Text>
                          {!!rule.note && (
                            <Text style={styles.ruleNote}>{rule.note}</Text>
                          )}
                        </View>
                        <View style={styles.ruleActions}>
                          <Pressable
                            accessibilityLabel={`Edit ${rule.name}`}
                            accessibilityRole="button"
                            onPress={() => beginEditRule(rule)}
                            style={styles.ruleActionButton}
                          >
                            <Text style={styles.editIcon}>✎</Text>
                          </Pressable>
                          <Pressable
                            accessibilityLabel={`Delete ${rule.name}`}
                            accessibilityRole="button"
                            onPress={() => confirmDelete(rule)}
                            style={styles.ruleActionButton}
                          >
                            <Text style={styles.deleteIcon}>🗑</Text>
                          </Pressable>
                        </View>
                      </View>
                    ))
                  ) : (
                    <Text style={styles.emptyText}>
                      No recurring schedules yet. Add one to automatically mark
                      matching calendar days.
                    </Text>
                  )}
                </ScrollView>
                <Pressable
                  accessibilityRole="button"
                  onPress={beginNewRule}
                  style={styles.addButton}
                >
                  <Text style={styles.addButtonText}>＋ Add schedule</Text>
                </Pressable>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: "rgba(19, 38, 48, 0.48)",
    padding: 18,
  },
  keyboardArea: {
    width: "100%",
    alignItems: "center",
  },
  modalCard: {
    width: "100%",
    maxWidth: 520,
    maxHeight: "92%",
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 18,
    elevation: 10,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  headerCopy: {
    flex: 1,
  },
  title: {
    color: "#263D52",
    fontSize: 20,
    fontWeight: "900",
  },
  subtitle: {
    color: "#5B7184",
    fontSize: 12,
    marginTop: 4,
  },
  closeButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
    backgroundColor: "#F1F5F9",
    marginLeft: 10,
  },
  closeButtonText: {
    color: "#5B7184",
    fontSize: 25,
    lineHeight: 28,
  },
  backButton: {
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  backButtonText: {
    color: "#087E79",
    fontSize: 14,
    fontWeight: "800",
  },
  ruleScroll: {
    flexShrink: 1,
  },
  ruleList: {
    gap: 10,
    paddingBottom: 6,
  },
  ruleCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 16,
    backgroundColor: "#F4FAF9",
  },
  ruleCopy: {
    flex: 1,
    gap: 3,
  },
  ruleName: {
    color: "#263D52",
    fontSize: 15,
    fontWeight: "900",
  },
  ruleDetails: {
    color: "#5B7184",
    fontSize: 11,
    lineHeight: 16,
  },
  ruleNote: {
    color: "#34475A",
    fontSize: 12,
    marginTop: 3,
  },
  ruleActions: {
    flexDirection: "row",
    gap: 4,
  },
  ruleActionButton: {
    width: 36,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
  },
  editIcon: {
    color: "#087E79",
    fontSize: 19,
    fontWeight: "800",
  },
  deleteIcon: {
    color: "#C21868",
    fontSize: 15,
    fontWeight: "700",
  },
  emptyText: {
    color: "#5B7184",
    fontSize: 14,
    lineHeight: 20,
    paddingVertical: 20,
  },
  addButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: "#D5F7F0",
    marginTop: 10,
  },
  addButtonText: {
    color: "#087E79",
    fontSize: 14,
    fontWeight: "900",
  },
  formScroll: {
    flexShrink: 1,
  },
  formContent: {
    paddingBottom: 8,
  },
  fieldLabel: {
    color: "#34475A",
    fontSize: 12,
    fontWeight: "800",
    marginTop: 12,
    marginBottom: 7,
  },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: "#D8E2E8",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "#263D52",
    backgroundColor: "#FFFFFF",
  },
  noteInput: {
    minHeight: 72,
    maxHeight: 120,
  },
  choiceRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  choiceButton: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: "#F1F5F9",
  },
  choiceButtonSelected: {
    backgroundColor: "#D5F7F0",
    borderWidth: 1,
    borderColor: "#087E79",
  },
  choiceText: {
    color: "#5B7184",
    fontSize: 12,
    fontWeight: "700",
  },
  choiceTextSelected: {
    color: "#087E79",
    fontWeight: "900",
  },
  weekdayRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 6,
  },
  weekdayButton: {
    flex: 1,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 19,
    backgroundColor: "#F1F5F9",
  },
  weekdayButtonSelected: {
    backgroundColor: "#087E79",
  },
  weekdayText: {
    color: "#5B7184",
    fontSize: 12,
    fontWeight: "800",
  },
  weekdayTextSelected: {
    color: "#FFFFFF",
  },
  helperText: {
    color: "#718294",
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  dateButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#D8E2E8",
    borderRadius: 14,
  },
  dateButtonText: {
    color: "#34475A",
    fontSize: 13,
    fontWeight: "700",
  },
  dateButtonIcon: {
    color: "#087E79",
    fontSize: 16,
  },
  durationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
  },
  durationCopy: {
    flex: 1,
  },
  durationTitle: {
    color: "#34475A",
    fontSize: 12,
    fontWeight: "800",
  },
  error: {
    color: "#B42318",
    fontSize: 12,
    marginTop: 10,
  },
  saveButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: "#087E79",
    marginTop: 16,
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
  },
});
