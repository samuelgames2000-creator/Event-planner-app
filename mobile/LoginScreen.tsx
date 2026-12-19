import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
} from "react-native";
import {
  ThemedPressable as Pressable,
  ThemedSafeAreaView as SafeAreaView,
  ThemedText as Text,
  ThemedTextInput as TextInput,
  ThemedView as View,
  useAppTheme,
} from "./Theme";

type AuthMode = "signup" | "signin";

export default function LoginScreen({
  onPreviewApp,
}: {
  onPreviewApp: () => void;
}) {
  const { darkMode } = useAppTheme();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [name, setName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [address, setAddress] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [message, setMessage] = useState("");

  const isSignUp = mode === "signup";

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setMessage("");
  }

  function submitForm() {
    if (isSignUp && !name.trim()) {
      setMessage("Enter your name to create an account.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setMessage("Enter a valid email address.");
      return;
    }

    if (!password) {
      setMessage("Enter your password.");
      return;
    }

    if (isSignUp && password.length < 8) {
      setMessage("Choose a password with at least 8 characters.");
      return;
    }

    setMessage(
      "This is a preview: no account was created and your details were not sent or saved."
    );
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
          <View style={styles.brandPill}>
            <View style={styles.brandDot} />
            <Text style={styles.brandName}>Gather</Text>
          </View>

          <Text style={styles.title}>
            {isSignUp ? "Let's get together" : "Welcome back"}
          </Text>
          <Text style={styles.subtitle}>
            {isSignUp
              ? "Create an account to start making plans with your people."
              : "Sign in to see what's happening with your people."}
          </Text>

          <View style={styles.formCard}>
            <View style={styles.modeTabs}>
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: !isSignUp }}
                onPress={() => changeMode("signin")}
                style={[
                  styles.modeTab,
                  !isSignUp && styles.modeTabSelected,
                ]}
              >
                <Text
                  style={[
                    styles.modeTabText,
                    !isSignUp && styles.modeTabTextSelected,
                  ]}
                >
                  Sign in
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: isSignUp }}
                onPress={() => changeMode("signup")}
                style={[
                  styles.modeTab,
                  isSignUp && styles.modeTabSelected,
                ]}
              >
                <Text
                  style={[
                    styles.modeTabText,
                    isSignUp && styles.modeTabTextSelected,
                  ]}
                >
                  Create account
                </Text>
              </Pressable>
            </View>

            {isSignUp && (
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Your name</Text>
                <TextInput
                  accessibilityLabel="Your name"
                  autoComplete="name"
                  autoCapitalize="words"
                  onChangeText={setName}
                  placeholder="e.g. Alex Morgan"
                  placeholderTextColor="#84939F"
                  returnKeyType="next"
                  style={styles.input}
                  value={name}
                />
              </View>
            )}

            {isSignUp && (
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Phone number (optional)</Text>
                <TextInput
                  accessibilityLabel="Phone number, optional"
                  autoComplete="tel"
                  keyboardType="phone-pad"
                  onChangeText={setPhoneNumber}
                  placeholder="Your phone number"
                  placeholderTextColor="#84939F"
                  returnKeyType="next"
                  style={styles.input}
                  textContentType="telephoneNumber"
                  value={phoneNumber}
                />
              </View>
            )}

            {isSignUp && (
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Address (optional)</Text>
                <TextInput
                  accessibilityLabel="Address, optional"
                  autoCapitalize="words"
                  onChangeText={setAddress}
                  placeholder="Street, suburb, city"
                  placeholderTextColor="#84939F"
                  multiline
                  returnKeyType="next"
                  style={[styles.input, styles.addressInput]}
                  textContentType="fullStreetAddress"
                  value={address}
                />
              </View>
            )}

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Email address</Text>
              <TextInput
                accessibilityLabel="Email address"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor="#84939F"
                returnKeyType="next"
                style={styles.input}
                textContentType="emailAddress"
                value={email}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Password</Text>
              <View style={styles.passwordRow}>
                <TextInput
                  accessibilityLabel="Password"
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  onChangeText={setPassword}
                  onSubmitEditing={submitForm}
                  placeholder={isSignUp ? "At least 8 characters" : "Password"}
                  placeholderTextColor="#84939F"
                  returnKeyType="done"
                  secureTextEntry={!passwordVisible}
                  style={styles.passwordInput}
                  textContentType={isSignUp ? "newPassword" : "password"}
                  value={password}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    passwordVisible ? "Hide password" : "Show password"
                  }
                  onPress={() => setPasswordVisible((visible) => !visible)}
                  style={styles.showPasswordButton}
                >
                  <Text style={styles.showPasswordText}>
                    {passwordVisible ? "Hide" : "Show"}
                  </Text>
                </Pressable>
              </View>
            </View>

            {!isSignUp && (
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  setMessage("Password reset will be available after setup.")
                }
                style={styles.forgotButton}
              >
                <Text style={styles.forgotText}>Forgot password?</Text>
              </Pressable>
            )}

            <Pressable
              accessibilityRole="button"
              onPress={submitForm}
              style={({ pressed }) => [
                styles.submitButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.submitButtonText}>
                {isSignUp ? "Create my account" : "Sign in"}
              </Text>
            </Pressable>

            {!!message && (
              <Text accessibilityLiveRegion="polite" style={styles.message}>
                {message}
              </Text>
            )}

            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or</Text>
              <View style={styles.dividerLine} />
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() =>
                setMessage(
                  "Facebook sign-in is a preview and has not been connected yet."
                )
              }
              style={({ pressed }) => [
                styles.facebookButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.facebookButtonText}>
                Continue with Facebook
              </Text>
            </Pressable>
            <Text style={styles.facebookNote}>
              Find friends who are already using Gather.
            </Text>
          </View>

          <Text style={styles.previewNote}>
            Sign-in is not connected yet. Please don't enter a real password.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onPreviewApp}
            style={styles.previewButton}
          >
            <Text style={styles.previewButtonText}>
              Preview Gather without signing in
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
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
    justifyContent: "center",
    padding: 22,
    paddingVertical: 30,
  },
  brandPill: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#D5F7F0",
    borderRadius: 24,
    paddingHorizontal: 15,
    paddingVertical: 9,
    marginBottom: 20,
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
  title: {
    color: "#263D52",
    fontSize: 30,
    fontWeight: "800",
    textAlign: "center",
  },
  subtitle: {
    color: "#355965",
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 8,
    marginBottom: 22,
  },
  formCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "#F0BED6",
    padding: 20,
    shadowColor: "#E2539A",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 3,
  },
  modeTabs: {
    flexDirection: "row",
    backgroundColor: "#FFE5F1",
    borderRadius: 18,
    padding: 4,
    marginBottom: 20,
  },
  modeTab: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    paddingHorizontal: 6,
  },
  modeTabSelected: {
    backgroundColor: "#FFD6E8",
  },
  modeTabText: {
    color: "#65798A",
    fontSize: 14,
    fontWeight: "600",
  },
  modeTabTextSelected: {
    color: "#B81362",
    fontWeight: "700",
  },
  fieldGroup: {
    marginBottom: 15,
  },
  fieldLabel: {
    color: "#34475A",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 7,
  },
  input: {
    minHeight: 52,
    backgroundColor: "#FBF9FC",
    borderWidth: 1,
    borderColor: "#E8DDEB",
    borderRadius: 16,
    paddingHorizontal: 15,
    color: "#263D52",
    fontSize: 15,
  },
  addressInput: {
    minHeight: 78,
    paddingTop: 13,
    textAlignVertical: "top",
  },
  passwordRow: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FBF9FC",
    borderWidth: 1,
    borderColor: "#E8DDEB",
    borderRadius: 16,
    paddingLeft: 15,
  },
  passwordInput: {
    flex: 1,
    minHeight: 50,
    color: "#263D52",
    fontSize: 15,
  },
  showPasswordButton: {
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 13,
  },
  showPasswordText: {
    color: "#087E79",
    fontSize: 13,
    fontWeight: "700",
  },
  forgotButton: {
    alignSelf: "flex-end",
    paddingVertical: 5,
    marginTop: -8,
    marginBottom: 12,
  },
  forgotText: {
    color: "#C21868",
    fontSize: 13,
    fontWeight: "600",
  },
  submitButton: {
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#087E79",
    borderRadius: 18,
    marginTop: 4,
    shadowColor: "#087E79",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 2,
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  buttonPressed: {
    opacity: 0.8,
  },
  message: {
    color: "#B81362",
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 12,
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginVertical: 19,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#F0CBE0",
  },
  dividerText: {
    color: "#84939F",
    fontSize: 13,
  },
  facebookButton: {
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1877F2",
    borderRadius: 17,
    paddingHorizontal: 12,
  },
  facebookButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  facebookNote: {
    color: "#5B7184",
    fontSize: 12,
    textAlign: "center",
    marginTop: 10,
  },
  previewNote: {
    color: "#355965",
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 18,
  },
  previewButton: {
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#087E79",
    borderRadius: 23,
    paddingHorizontal: 16,
    marginTop: 12,
  },
  previewButtonText: {
    color: "#087E79",
    fontSize: 14,
    fontWeight: "700",
  },
});
