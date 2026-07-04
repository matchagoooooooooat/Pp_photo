import AsyncStorage from '@react-native-async-storage/async-storage';

const PASSCODE_KEY = 'pp_photo.passcode.v1';

/** Length of the fixed numeric passcode. */
export const PASSCODE_LENGTH = 4;

/** Returns true when a passcode has been set. */
export async function hasPasscode(): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(PASSCODE_KEY);
    return !!value && value.length === PASSCODE_LENGTH;
  } catch {
    return false;
  }
}

/** Persists a new 4-digit passcode. */
export async function setPasscode(code: string): Promise<void> {
  await AsyncStorage.setItem(PASSCODE_KEY, code);
}

/** Removes the passcode (disables the lock). */
export async function clearPasscode(): Promise<void> {
  await AsyncStorage.removeItem(PASSCODE_KEY);
}

/** Checks a candidate code against the stored passcode. */
export async function verifyPasscode(code: string): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(PASSCODE_KEY);
    return !!value && value === code;
  } catch {
    return false;
  }
}
