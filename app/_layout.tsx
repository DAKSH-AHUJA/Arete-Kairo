import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { router, Stack } from 'expo-router'
import { useEffect, useMemo } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { supabase } from '../lib/supabase'
import { useAppStore } from '../store'

export default function RootLayout() {
  const queryClient = useMemo(() => new QueryClient(), [])
  const { session, isLoading, setIsLoading, setSession, setUser } = useAppStore()

  useEffect(() => {
    let mounted = true

    const init = async () => {
      try {
        const { data } = await supabase.auth.getSession()
        if (!mounted) return

        setSession(data.session ?? null)
        const u = data.session?.user ?? null
        setUser(
          u
            ? {
                id: u.id,
                email: u.email ?? null,
                full_name: (u.user_metadata?.full_name as string | undefined) ?? null,
              }
            : null
        )
      } finally {
        if (mounted) setIsLoading(false)
      }
    }

    init()

    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
      const u = newSession?.user ?? null
      setUser(
        u
          ? {
              id: u.id,
              email: u.email ?? null,
              full_name: (u.user_metadata?.full_name as string | undefined) ?? null,
            }
          : null
      )
    })

    return () => {
      mounted = false
      sub.subscription.unsubscribe()
    }
  }, [setIsLoading, setSession, setUser])

  useEffect(() => {
    if (isLoading) return
    if (session) router.replace('/(tabs)/')
    else router.replace('/(auth)/login')
  }, [isLoading, session])

  if (isLoading) {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator />
          </View>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    )
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <Stack screenOptions={{ headerShown: false }} />
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

