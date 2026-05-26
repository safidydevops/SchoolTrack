import { useSQLiteContext, SQLiteProvider } from 'expo-sqlite';
import { Stack, usePathname, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ActivityIndicator, Alert, Appearance, View } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';

import '../global.css';

import { migrateAndSeed } from '../lib/db/migrations';
import { DB } from '../lib/db/schema';
import type { UserRole } from '../lib/db/schema';
import { useRoleStore } from '../lib/store/roleStore';

function MigrationsGate({ children }: { children: ReactNode }) {
  const db = useSQLiteContext() as SQLiteDatabase;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await migrateAndSeed(db);
        if (!cancelled) setReady(true);
      } catch (e) {
        if (cancelled) return;
        Alert.alert('Erreur base de données', e instanceof Error ? e.message : 'Impossible initialiser SQLite.');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [db]);

  if (!ready) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator />
      </View>
    );
  }

  return <>{children}</>;
}

export default function RootLayout() {
  const role = useRoleStore((s) => s.role);

  const isDark = useMemo(() => {
    const scheme = Appearance.getColorScheme();
    return scheme === 'dark';
  }, []);

  return (
    <View className={isDark ? 'dark flex-1 bg-[#0F172A]' : 'flex-1 bg-[#F9FAFB]'}>
      <SQLiteProvider databaseName={DB.name}>
        <MigrationsGate>
          <RootStack role={role} />
        </MigrationsGate>
      </SQLiteProvider>
    </View>
  );
}

function RootStack({ role }: { role: UserRole | null }) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!role && pathname !== '/select-role') {
      router.replace('/select-role');
      return;
    }
    if (role && pathname === '/select-role') {
      router.replace('/');
    }
  }, [role, router, pathname]);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="select-role" />
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}

