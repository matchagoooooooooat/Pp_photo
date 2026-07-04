import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LibraryProvider } from './src/context/LibraryContext';
import LockGate from './src/components/LockGate';
import LibraryScreen from './src/screens/LibraryScreen';

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <LockGate>
          <LibraryProvider>
            <LibraryScreen />
          </LibraryProvider>
        </LockGate>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
