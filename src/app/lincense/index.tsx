import React, { useState } from "react";
import {
  ActivityIndicator,
  Clipboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import {
  saveLicense,
  verifyLicenseWithServer,
} from "../../services/lincese";

export default function LicenseScreen() {
  const router = useRouter();
  const [keyInput, setKeyInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePaste = async () => {
    const text = await Clipboard.getString();
    if (text) {
      setKeyInput(text.trim());
      setError(null);
    }
  };

  const handleActivate = async () => {
    const cleaned = keyInput.trim();
    if (!cleaned) {
      setError("Please enter your license key.");
      return;
    }

    setLoading(true);
    setError(null);

    const result = await verifyLicenseWithServer(cleaned);
    setLoading(false);

    if (!result.valid) {
      setError(result.message);
      return;
    }

    await saveLicense(cleaned);
    router.replace("/");
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.card}>
        <Text style={styles.badge}>LICENSE REQUIRED</Text>
        <Text style={styles.title}>Activate RentUp</Text>
        <Text style={styles.subtitle}>
          Enter a valid license key to unlock the application.
        </Text>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            placeholder="Paste license key here..."
            placeholderTextColor="#64748b"
            value={keyInput}
            onChangeText={(t) => {
              setKeyInput(t);
              if (error) setError(null);
            }}
            autoCapitalize="none"
            autoCorrect={false}
            multiline
          />
        </View>

        <Pressable style={styles.pasteBtn} onPress={handlePaste}>
          <Text style={styles.pasteText}>Paste from Clipboard</Text>
        </Pressable>

        <Pressable
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleActivate}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#08101c" />
          ) : (
            <Text style={styles.buttonText}>Verify & Activate</Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0b0e14",
    justifyContent: "center",
    padding: 20,
  },
  card: {
    backgroundColor: "#131823",
    borderRadius: 18,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  badge: {
    alignSelf: "flex-start",
    fontSize: 11,
    fontWeight: "700",
    color: "#38bdf8",
    backgroundColor: "rgba(56,189,248,0.12)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#f8fafc",
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    color: "#94a3b8",
    marginBottom: 20,
    lineHeight: 19,
  },
  errorBox: {
    backgroundColor: "rgba(239,68,68,0.15)",
    borderColor: "rgba(239,68,68,0.4)",
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  errorText: {
    color: "#fca5a5",
    fontSize: 13,
  },
  inputRow: {
    backgroundColor: "#0b0e14",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    padding: 12,
    marginBottom: 10,
  },
  input: {
    color: "#f8fafc",
    fontSize: 13,
    minHeight: 72,
    textAlignVertical: "top",
  },
  pasteBtn: {
    alignSelf: "flex-end",
    marginBottom: 18,
  },
  pasteText: {
    color: "#38bdf8",
    fontSize: 12,
    fontWeight: "600",
  },
  button: {
    backgroundColor: "#38bdf8",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: "#08101c",
    fontSize: 15,
    fontWeight: "700",
  },
});