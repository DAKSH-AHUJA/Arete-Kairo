import AsyncStorage from '@react-native-async-storage/async-storage'
import type { Session } from '@supabase/supabase-js'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

export type AppUser = {
  id: string
  email: string | null
  full_name: string | null
}

type AppState = {
  session: Session | null
  user: AppUser | null
  isLoading: boolean
}

type AppActions = {
  setSession: (session: Session | null) => void
  setUser: (user: AppUser | null) => void
  setIsLoading: (isLoading: boolean) => void
  clearAll: () => void
}

export const useAppStore = create<AppState & AppActions>()(
  persist(
    (set) => ({
      session: null,
      user: null,
      isLoading: true,
      setSession: (session) => set({ session }),
      setUser: (user) => set({ user }),
      setIsLoading: (isLoading) => set({ isLoading }),
      clearAll: async () => {
        await AsyncStorage.removeItem('lifetracker-store')
        set({ session: null, user: null, isLoading: false })
      },
    }),
    {
      name: 'lifetracker-store',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ session: state.session }),
    }
  )
)

