import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LibraryProvider } from './src/context/LibraryContext';
import LibraryScreen from './src/screens/LibraryScreen';

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <LibraryProvider>
          <StatusBar style="dark" />
          <LibraryScreen />
        </LibraryProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
