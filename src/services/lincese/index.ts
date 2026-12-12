import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const LICENSE_STORAGE_KEY = "rentup_license_key";
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || "https://rentup-tnom.onrender.com";

export interface VerifyResponse {
  valid: boolean;
  message: string;
  plan?: "permanent" | "timed";
  expiresAt?: string | null;
}

export async function getSavedLicense(): Promise<string | null> {
  if (Platform.OS === "web") {
    return localStorage.getItem(LICENSE_STORAGE_KEY);
  }
  return await SecureStore.getItemAsync(LICENSE_STORAGE_KEY);
}

export async function saveLicense(key: string): Promise<void> {
  const trimmed = key.trim();
  if (Platform.OS === "web") {
    localStorage.setItem(LICENSE_STORAGE_KEY, trimmed);
    return;
  }
  await SecureStore.setItemAsync(LICENSE_STORAGE_KEY, trimmed);
}

export async function removeLicense(): Promise<void> {
  if (Platform.OS === "web") {
    localStorage.removeItem(LICENSE_STORAGE_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(LICENSE_STORAGE_KEY);
}

export async function verifyLicenseWithServer(licenseKey: string): Promise<VerifyResponse> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/license/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ licenseKey: licenseKey.trim() }),
    });

    const json = await res.json();

    if (res.ok && json.success) {
      return {
        valid: true,
        message: json.message,
        plan: json.data?.plan,
        expiresAt: json.data?.expiresAt ?? null,
      };
    }

    return {
      valid: false,
      message: json.message || "Invalid or expired license key",
    };
  } catch (error) {
    return {
      valid: false,
      message: "Unable to reach license server. Check your internet connection.",
    };
  }
}