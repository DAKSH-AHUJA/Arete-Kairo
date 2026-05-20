import { Ionicons } from '@expo/vector-icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { router } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { useMemo, useRef, useState } from 'react'
import {
  Animated,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native'
import { PieChart } from 'react-native-gifted-charts'
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'

import { supabase } from '../../lib/supabase'
import { getActiveAlertsCount, getTimeAgoLabel } from '../../lib/statsEngine'
import { useAppStore } from '../../store'
import type { Habit, HealthLog, SkillSession, Todo } from '../../types'

const COLORS = {
  home: '#7F77DD',
  health: '#E85D75',
  skills: '#7F77DD',
  habits: '#1D9E75',
  tasks: '#378ADD',
  ideas: '#EF9F27',
}

type HabitLogRow = {
  id: string
  habit_id: string
  completed_date: string
  created_at: string
}

type ActivityItem = {
  id: string
  color: string
  text: string
  at: string
}

function usePulse() {
  const opacity = useRef(new Animated.Value(0.45)).current
  useMemo(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.45, duration: 600, useNativeDriver: true }),
      ])
    ).start()
  }, [opacity])
  return opacity
}

function Skeleton({ className }: { className: string }) {
  const opacity = usePulse()
  return <Animated.View className={`rounded-xl bg-gray-200 ${className}`} style={{ opacity }} />
}

export default function HomeScreen() {
  const queryClient = useQueryClient()
  const { width } = useWindowDimensions()
  const user = useAppStore((s) => s.user)
  const firstName = user?.full_name?.split(' ')[0] ?? 'there'
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const todayDate = new Date().toISOString().slice(0, 10)
  const isLargeScreen = width >= 768
  const [activeQuickAdd, setActiveQuickAdd] = useState<string | null>(null)

  const habitsQuery = useQuery({
    queryKey: ['habits'],
    queryFn: async (): Promise<Habit[]> => {
      const { data, error } = await supabase
        .from('habits')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true })
      if (error) throw error
      return data ?? []
    },
  })

  const habitLogsQuery = useQuery({
    queryKey: ['habit-logs-today', todayDate],
    queryFn: async (): Promise<HabitLogRow[]> => {
      const { data, error } = await supabase
        .from('habit_logs')
        .select('*')
        .eq('completed_date', todayDate)
      if (error) throw error
      return data ?? []
    },
  })

  const healthLogsQuery = useQuery({
    queryKey: ['health-logs-today', todayDate],
    queryFn: async (): Promise<HealthLog[]> => {
      const { data, error } = await supabase
        .from('health_logs')
        .select('*')
        .gte('logged_at', `${todayDate}T00:00:00.000Z`)
        .order('logged_at', { ascending: false })
      if (error) throw error
      return data ?? []
    },
  })

  const skillSessionsQuery = useQuery({
    queryKey: ['skill-sessions-today', todayDate],
    queryFn: async (): Promise<SkillSession[]> => {
      const { data, error } = await supabase
        .from('skill_sessions')
        .select('*')
        .gte('logged_at', `${todayDate}T00:00:00.000Z`)
        .order('logged_at', { ascending: false })
      if (error) throw error
      return data ?? []
    },
  })

  const todosQuery = useQuery({
    queryKey: ['todos-open', todayDate],
    queryFn: async (): Promise<Todo[]> => {
      const { data, error } = await supabase
        .from('todos')
        .select('*')
        .eq('completed', false)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []).filter((t) => !t.due_date || t.due_date === todayDate)
    },
  })

  const toggleHabitMutation = useMutation({
    mutationFn: async (habitId: string) => {
      const existing = (habitLogsQuery.data ?? []).find((h) => h.habit_id === habitId)
      if (existing) {
        const { error } = await supabase.from('habit_logs').delete().eq('id', existing.id)
        if (error) throw error
      } else {
        const { error } = await supabase.from('habit_logs').insert({ habit_id: habitId })
        if (error) throw error
      }
    },
    onSuccess: () => {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      void queryClient.invalidateQueries({ queryKey: ['habit-logs-today', todayDate] })
      void queryClient.invalidateQueries({ queryKey: ['recent-activity'] })
    },
  })

  const onRefresh = async () => {
    await Promise.all([
      habitsQuery.refetch(),
      habitLogsQuery.refetch(),
      healthLogsQuery.refetch(),
      skillSessionsQuery.refetch(),
      todosQuery.refetch(),
    ])
  }

  const completedHabitCount = (habitLogsQuery.data ?? []).length
  const totalHabitCount = (habitsQuery.data ?? []).length

  const sleepHours = useMemo(() => {
    const sleep = (healthLogsQuery.data ?? []).find((h) => h.type === 'sleep')
    if (!sleep) return 0
    const val = sleep.value as { hours?: number; duration_hours?: number }
    return val.hours ?? val.duration_hours ?? 0
  }, [healthLogsQuery.data])

  const caloriesToday = useMemo(() => {
    return (healthLogsQuery.data ?? [])
      .filter((h) => h.type === 'meal')
      .reduce((sum, h) => {
        const val = h.value as { calories?: number }
        return sum + (val.calories ?? 0)
      }, 0)
  }, [healthLogsQuery.data])

  const studiedMinutes = useMemo(() => {
    return (skillSessionsQuery.data ?? []).reduce((sum, s) => sum + s.duration_minutes, 0)
  }, [skillSessionsQuery.data])

  const alertsCount = getActiveAlertsCount({
    todosDueToday: (todosQuery.data ?? []).length,
    incompleteHabits: Math.max(totalHabitCount - completedHabitCount, 0),
    lastSleepHours: sleepHours,
  })

  const recentActivity = useMemo((): ActivityItem[] => {
    const healthItems = (healthLogsQuery.data ?? []).slice(0, 2).map((h) => ({
      id: `health-${h.id}`,
      color: COLORS.health,
      text: `You logged a ${h.type}`,
      at: h.logged_at,
    }))
    const skillItems = (skillSessionsQuery.data ?? []).slice(0, 2).map((s) => ({
      id: `skill-${s.id}`,
      color: COLORS.skills,
      text: `Skill session · ${s.duration_minutes} min`,
      at: s.logged_at,
    }))
    const habitItems = (habitLogsQuery.data ?? []).slice(0, 2).map((h) => {
      const habitName = (habitsQuery.data ?? []).find((x) => x.id === h.habit_id)?.title ?? 'Habit'
      return {
        id: `habit-${h.id}`,
        color: COLORS.habits,
        text: `${habitName} checked in`,
        at: h.created_at,
      }
    })

    return [...healthItems, ...skillItems, ...habitItems]
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
      .slice(0, 6)
  }, [habitLogsQuery.data, habitsQuery.data, healthLogsQuery.data, skillSessionsQuery.data])

  const isLoadingCore =
    habitsQuery.isLoading ||
    habitLogsQuery.isLoading ||
    healthLogsQuery.isLoading ||
    skillSessionsQuery.isLoading ||
    todosQuery.isLoading

  return (
    <ScrollView
      className="flex-1 bg-gray-50"
      contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
      refreshControl={<RefreshControl refreshing={isLoadingCore} onRefresh={onRefresh} />}
    >
      <View className="mb-5 flex-row items-start justify-between">
        <View>
          <Text className="text-2xl font-bold text-black">{`${greeting}, ${firstName}`}</Text>
          <Text className="mt-1 text-sm text-gray-500">{format(new Date(), 'EEEE, d MMMM yyyy')}</Text>
        </View>
        <Pressable className="relative rounded-xl bg-white p-2">
          <Ionicons name="notifications-outline" size={22} color="#111827" />
          {alertsCount > 0 ? (
            <View className="absolute -right-1 -top-1 min-h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1">
              <Text className="text-xs font-semibold text-white">{alertsCount}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      <View className="mb-5">
        <Text className="mb-3 text-base font-semibold text-black">Today at a glance</Text>
        <ScrollView
          horizontal={!isLargeScreen}
          scrollEnabled={!isLargeScreen}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 10 }}
        >
          {isLoadingCore ? (
            <>
              <Skeleton className="h-[85px] w-[90px]" />
              <Skeleton className="h-[85px] w-[90px]" />
              <Skeleton className="h-[85px] w-[90px]" />
              <Skeleton className="h-[85px] w-[90px]" />
            </>
          ) : (
            <>
              <View className="h-[85px] w-[90px] rounded-xl bg-white p-2 shadow-sm">
                <View className="flex-row items-center justify-between">
                  <Ionicons name="repeat" size={14} color={COLORS.habits} />
                  <PieChart
                    data={[
                      { value: completedHabitCount, color: COLORS.habits },
                      { value: Math.max(totalHabitCount - completedHabitCount, 0), color: '#E5E7EB' },
                    ]}
                    donut
                    radius={12}
                    innerRadius={8}
                  />
                </View>
                <Text className="mt-2 text-lg font-bold text-black">{`${completedHabitCount}/${totalHabitCount}`}</Text>
                <Text className="text-xs text-gray-500">Habits</Text>
              </View>

              <StatCard icon="moon" color={COLORS.home} value={sleepHours ? `${sleepHours}h` : '--'} label="Sleep" />
              <StatCard icon="flame" color={COLORS.health} value={String(caloriesToday)} label="Calories" />
              <StatCard icon="school" color={COLORS.skills} value={`${studiedMinutes}m`} label="Skills" />
            </>
          )}
        </ScrollView>
      </View>

      <View className="mb-5">
        <Text className="mb-3 text-base font-semibold text-black">Habit check-in</Text>
        {habitsQuery.isLoading ? (
          <View className="flex-row gap-2">
            <Skeleton className="h-10 w-24" />
            <Skeleton className="h-10 w-24" />
            <Skeleton className="h-10 w-24" />
          </View>
        ) : (
          <FlatList
            horizontal
            data={habitsQuery.data ?? []}
            keyExtractor={(item) => item.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
            renderItem={({ item }) => {
              const done = (habitLogsQuery.data ?? []).some((h) => h.habit_id === item.id)
              return (
                <HabitChip
                  name={item.title}
                  icon={item.icon}
                  color={item.color}
                  done={done}
                  onPress={() => toggleHabitMutation.mutate(item.id)}
                />
              )
            }}
          />
        )}
      </View>

      <View className="mb-5">
        <Text className="mb-3 text-base font-semibold text-black">Quick add</Text>
        <View className="flex-row flex-wrap gap-2">
          <QuickAction title="Log Workout" color={COLORS.health} onPress={() => setActiveQuickAdd('Log Workout')} />
          <QuickAction title="Study Session" color={COLORS.skills} onPress={() => setActiveQuickAdd('Study Session')} />
          <QuickAction title="Add Task" color={COLORS.tasks} onPress={() => setActiveQuickAdd('Add Task')} />
          <QuickAction title="Capture Idea" color={COLORS.ideas} onPress={() => setActiveQuickAdd('Capture Idea')} />
        </View>
      </View>

      <View className="mb-5">
        <View className="mb-3 flex-row items-center justify-between">
          <Text className="text-base font-semibold text-black">Today's tasks</Text>
          <Pressable onPress={() => router.push('/(tabs)/tasks')}>
            <Text className="text-sm font-semibold" style={{ color: COLORS.tasks }}>
              See all
            </Text>
          </Pressable>
        </View>
        {todosQuery.isLoading ? (
          <View className="gap-2">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </View>
        ) : (
          (todosQuery.data ?? []).slice(0, 4).map((todo) => (
            <View key={todo.id} className="mb-2 flex-row items-center rounded-xl bg-white p-3">
              <Ionicons
                name={todo.completed ? 'checkmark-circle' : 'ellipse-outline'}
                size={20}
                color={todo.completed ? COLORS.tasks : '#9CA3AF'}
              />
              <Text className="ml-2 flex-1 text-sm text-black">{todo.title}</Text>
              <View
                className="h-2.5 w-2.5 rounded-full"
                style={{
                  backgroundColor:
                    todo.priority === 'high' ? '#DC2626' : todo.priority === 'medium' ? '#EAB308' : '#22C55E',
                }}
              />
            </View>
          ))
        )}
      </View>

      <View>
        <Text className="mb-3 text-base font-semibold text-black">Recent activity</Text>
        {isLoadingCore ? (
          <View className="gap-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </View>
        ) : (
          recentActivity.map((item) => (
            <View key={item.id} className="mb-2 flex-row items-center rounded-xl bg-white p-3">
              <View className="mr-2 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
              <Text className="flex-1 text-sm text-gray-800">{item.text}</Text>
              <Text className="text-xs text-gray-500">{getTimeAgoLabel(item.at)}</Text>
            </View>
          ))
        )}
      </View>

      <Modal transparent visible={Boolean(activeQuickAdd)} animationType="slide">
        <Pressable className="flex-1 justify-end bg-black/30" onPress={() => setActiveQuickAdd(null)}>
          <Pressable className="rounded-t-3xl bg-white p-5">
            <View className="mb-3 h-1.5 w-12 self-center rounded-full bg-gray-300" />
            <Text className="text-lg font-semibold text-black">{activeQuickAdd}</Text>
            <Text className="mt-2 text-sm text-gray-500">Bottom sheet scaffold. Hook your form here.</Text>
            <Pressable
              className="mt-4 h-11 items-center justify-center rounded-xl"
              style={{ backgroundColor: COLORS.home }}
              onPress={() => setActiveQuickAdd(null)}
            >
              <Text className="font-semibold text-white">Close</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  )
}

function StatCard({
  icon,
  color,
  value,
  label,
}: {
  icon: keyof typeof Ionicons.glyphMap
  color: string
  value: string
  label: string
}) {
  return (
    <View className="h-[85px] w-[90px] rounded-xl bg-white p-2 shadow-sm">
      <Ionicons name={icon} size={14} color={color} />
      <Text className="mt-2 text-lg font-bold text-black">{value}</Text>
      <Text className="text-xs text-gray-500">{label}</Text>
    </View>
  )
}

function HabitChip({
  name,
  icon,
  color,
  done,
  onPress,
}: {
  name: string
  icon: string
  color: string
  done: boolean
  onPress: () => void
}) {
  const scale = useSharedValue(1)
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }))

  return (
    <Reanimated.View style={animatedStyle}>
      <Pressable
        onPress={() => {
          scale.value = withSpring(1.07, { damping: 9, stiffness: 250 }, () => {
            scale.value = withSpring(1)
          })
          onPress()
        }}
        className={`flex-row items-center rounded-full border px-3 py-2 ${done ? 'border-transparent' : 'border-gray-300 bg-white'}`}
        style={done ? { backgroundColor: color } : undefined}
      >
        <Ionicons name={(icon as keyof typeof Ionicons.glyphMap) || 'checkmark-circle'} size={14} color={done ? '#FFFFFF' : '#6B7280'} />
        <Text className={`ml-1 text-sm ${done ? 'text-white' : 'text-gray-700'}`}>{name}</Text>
        {done ? <Ionicons name="checkmark" size={14} color="#FFFFFF" style={{ marginLeft: 4 }} /> : null}
      </Pressable>
    </Reanimated.View>
  )
}

function QuickAction({ title, color, onPress }: { title: string; color: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      className="h-[76px] w-[48.5%] rounded-xl p-3"
      style={{ backgroundColor: `${color}20` }}
    >
      <View className="h-6 w-6 rounded-md" style={{ backgroundColor: color }} />
      <Text className="mt-2 text-sm font-medium text-gray-800">{title}</Text>
    </Pressable>
  )
}

