import { useState } from "react";
import LoginScreen from "./LoginScreen";
import ScheduleScreen from "./ScheduleScreen";

export default function App() {
  const [showSchedulePreview, setShowSchedulePreview] = useState(false);

  if (showSchedulePreview) {
    return <ScheduleScreen onBack={() => setShowSchedulePreview(false)} />;
  }

  return <LoginScreen onPreviewSchedule={() => setShowSchedulePreview(true)} />;
}
