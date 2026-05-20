import DateTimePicker from '@react-native-community/datetimepicker'
import Slider from '@react-native-community/slider'
import { Ionicons } from '@expo/vector-icons'
import { Canvas, Circle } from '@shopify/react-native-skia'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { addDays, endOfWeek, format, startOfWeek, subDays } from 'date-fns'
import { useMemo, useState } from 'react'
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native'
import { Swipeable } from 'react-native-gesture-handler'
import { BarChart, LineChart, PieChart } from 'react-native-gifted-charts'
import Modal from 'react-native-modal'

import { supabase } from '../../lib/supabase'
import type { HealthLog } from '../../types'

const ROSE = '#E85D75'
const SUBTABS = ['Overview', 'Workouts', 'Sleep', 'Nutrition', 'Cardio'] as const
type Subtab = (typeof SUBTABS)[number]

type WorkoutExercise = { name: string; sets: string; reps: string; weight: string }
type MealFood = { name: string; calories: string; protein: string; carbs: string; fat: string }
type SheetType = 'action' | 'workout' | 'sleep' | 'meal' | null

export default function HealthScreen() {
  const queryClient = useQueryClient()
  const [activeSubtab, setActiveSubtab] = useState<Subtab>('Overview')
  const [openSheet, setOpenSheet] = useState<SheetType>(null)

  const logsQuery = useQuery({
    queryKey: ['health-logs-all'],
    queryFn: async (): Promise<HealthLog[]> => {
      const { data, error } = await supabase.from('health_logs').select('*').order('logged_at', { ascending: false })
      if (error) throw error
      return data ?? []
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('health_logs').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['health-logs-all'] }),
  })

  const createMutation = useMutation({
    mutationFn: async (payload: { type: string; value: Record<string, unknown> }) => {
      const { error } = await supabase.from('health_logs').insert({
        type: payload.type,
        value: payload.value,
      })
      if (error) throw error
    },
    onSuccess: () => {
      setOpenSheet(null)
      void queryClient.invalidateQueries({ queryKey: ['health-logs-all'] })
    },
  })

  const logs = logsQuery.data ?? []
  const sleepLogs = logs.filter((l) => l.type === 'sleep')
  const workoutLogs = logs.filter((l) => l.type === 'workout')
  const mealLogs = logs.filter((l) => l.type === 'meal')
  const cardioLogs = logs.filter((l) => l.type === 'cardio')

  const workoutsPerDay = useMemo(() => {
    const start = startOfWeek(new Date(), { weekStartsOn: 1 })
    const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))
    return days.map((day) => {
      const key = format(day, 'yyyy-MM-dd')
      const done = workoutLogs.some((w) => format(new Date(w.logged_at), 'yyyy-MM-dd') === key)
      return { label: format(day, 'EEEEE'), done }
    })
  }, [workoutLogs])

  const sleep7 = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = subDays(new Date(), 6 - i)
      const key = format(d, 'yyyy-MM-dd')
      const found = sleepLogs.find((s) => format(new Date(s.logged_at), 'yyyy-MM-dd') === key)
      const v = (found?.value as { hoursSlept?: number; hours?: number } | undefined) ?? {}
      const h = v.hoursSlept ?? v.hours ?? 0
      return { label: format(d, 'EEEEE'), value: h }
    })
  }, [sleepLogs])

  const sleep14 = useMemo(() => {
    return Array.from({ length: 14 }, (_, i) => {
      const d = subDays(new Date(), 13 - i)
      const key = format(d, 'yyyy-MM-dd')
      const found = sleepLogs.find((s) => format(new Date(s.logged_at), 'yyyy-MM-dd') === key)
      const v = (found?.value as { hoursSlept?: number; hours?: number } | undefined) ?? {}
      return { label: format(d, 'd'), value: v.hoursSlept ?? v.hours ?? 0 }
    })
  }, [sleepLogs])

  const calories14 = useMemo(() => {
    return Array.from({ length: 14 }, (_, i) => {
      const d = subDays(new Date(), 13 - i)
      const key = format(d, 'yyyy-MM-dd')
      const cals = mealLogs
        .filter((m) => format(new Date(m.logged_at), 'yyyy-MM-dd') === key)
        .reduce((sum, m) => {
          const v = (m.value as { totalCalories?: number } | undefined) ?? {}
          return sum + (v.totalCalories ?? 0)
        }, 0)
      return { label: format(d, 'd'), value: cals }
    })
  }, [mealLogs])

  const nutritionToday = useMemo(() => {
    const todayKey = format(new Date(), 'yyyy-MM-dd')
    const todaysMeals = mealLogs.filter((m) => format(new Date(m.logged_at), 'yyyy-MM-dd') === todayKey)
    const totals = todaysMeals.reduce(
      (acc, m) => {
        const foods = ((m.value as { foods?: MealFood[] } | undefined)?.foods ?? []) as MealFood[]
        for (const f of foods) {
          acc.protein += Number(f.protein || 0)
          acc.carbs += Number(f.carbs || 0)
          acc.fat += Number(f.fat || 0)
          acc.calories += Number(f.calories || 0)
        }
        return acc
      },
      { protein: 0, carbs: 0, fat: 0, calories: 0 }
    )
    return totals
  }, [mealLogs])

  const sleepAvgWeek = useMemo(() => {
    const v = sleep7.map((s) => s.value).filter((x) => x > 0)
    if (v.length === 0) return 0
    return v.reduce((a, b) => a + b, 0) / v.length
  }, [sleep7])

  const calsToday = nutritionToday.calories
  const workoutDone = workoutLogs.some((w) => format(new Date(w.logged_at), 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd'))
  const sleepHoursToday = sleep7[sleep7.length - 1]?.value ?? 0
  const healthScore = Math.round(
    (workoutDone ? 33 : 0) + (sleepHoursToday >= 7 ? 33 : (sleepHoursToday / 7) * 33) + (calsToday > 0 ? 34 : 0)
  )

  const streakDays = useMemo(() => {
    let streak = 0
    for (let i = 0; i < 14; i += 1) {
      const key = format(subDays(new Date(), i), 'yyyy-MM-dd')
      const has = workoutLogs.some((w) => format(new Date(w.logged_at), 'yyyy-MM-dd') === key)
      if (!has) break
      streak += 1
    }
    return streak
  }, [workoutLogs])

  const weeks8 = useMemo(() => {
    const thisWeekStart = startOfWeek(new Date(), { weekStartsOn: 1 })
    return Array.from({ length: 8 }, (_, i) => {
      const weekStart = addDays(thisWeekStart, -7 * (7 - i))
      const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 })
      const count = workoutLogs.filter((w) => {
        const d = new Date(w.logged_at)
        return d >= weekStart && d <= weekEnd
      }).length
      return { label: format(weekStart, 'MMM d'), value: count }
    })
  }, [workoutLogs])

  const groupedMeals = useMemo(() => {
    const order = ['Breakfast', 'Lunch', 'Dinner', 'Snack']
    const groups: Record<string, HealthLog[]> = { Breakfast: [], Lunch: [], Dinner: [], Snack: [] }
    for (const meal of mealLogs) {
      const t = ((meal.value as { mealType?: string } | undefined)?.mealType ?? 'Snack') as string
      const key = t[0].toUpperCase() + t.slice(1).toLowerCase()
      if (!groups[key]) groups[key] = []
      groups[key].push(meal)
    }
    return order.map((k) => ({ mealType: k, items: groups[k] ?? [] }))
  }, [mealLogs])

  return (
    <View className="flex-1 bg-white">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="max-h-14 border-b border-gray-100 px-4 py-2">
        <View className="flex-row gap-2">
          {SUBTABS.map((tab) => {
            const active = tab === activeSubtab
            return (
              <Pressable
                key={tab}
                onPress={() => setActiveSubtab(tab)}
                className="rounded-full px-4 py-2"
                style={{ backgroundColor: active ? ROSE : '#F3F4F6' }}
              >
                <Text style={{ color: active ? '#FFFFFF' : '#374151', fontWeight: '600' }}>{tab}</Text>
              </Pressable>
            )
          })}
        </View>
      </ScrollView>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
        {activeSubtab === 'Overview' ? (
          <OverviewTab
            healthScore={healthScore}
            streakDays={streakDays}
            avgSleep={sleepAvgWeek}
            calsToday={calsToday}
            workoutsPerDay={workoutsPerDay}
            sleep7={sleep7}
            nutritionToday={nutritionToday}
          />
        ) : null}
        {activeSubtab === 'Sleep' ? <SleepTab sleep14={sleep14} sleepLogs={sleepLogs} /> : null}
        {activeSubtab === 'Workouts' ? (
          <WorkoutTab
            weeks8={weeks8}
            workoutLogs={workoutLogs}
            onDelete={(id) => deleteMutation.mutate(id)}
          />
        ) : null}
        {activeSubtab === 'Nutrition' ? (
          <NutritionTab calories14={calories14} nutritionToday={nutritionToday} groupedMeals={groupedMeals} />
        ) : null}
        {activeSubtab === 'Cardio' ? <CardioTab logs={cardioLogs} /> : null}
      </ScrollView>

      <Pressable
        onPress={() => setOpenSheet('action')}
        className="absolute bottom-6 right-5 h-14 w-14 items-center justify-center rounded-full"
        style={{ backgroundColor: ROSE }}
      >
        <Ionicons name="add" size={28} color="#FFF" />
      </Pressable>

      <ActionSheet open={openSheet === 'action'} onClose={() => setOpenSheet(null)} onPick={(v) => setOpenSheet(v)} />
      <WorkoutSheet
        open={openSheet === 'workout'}
        onClose={() => setOpenSheet(null)}
        onSave={(value) => createMutation.mutate({ type: 'workout', value })}
      />
      <SleepSheet
        open={openSheet === 'sleep'}
        onClose={() => setOpenSheet(null)}
        onSave={(value) => createMutation.mutate({ type: 'sleep', value })}
      />
      <MealSheet
        open={openSheet === 'meal'}
        onClose={() => setOpenSheet(null)}
        onSave={(value) => createMutation.mutate({ type: 'meal', value })}
      />
    </View>
  )
}

function OverviewTab({
  healthScore,
  streakDays,
  avgSleep,
  calsToday,
  workoutsPerDay,
  sleep7,
  nutritionToday,
}: {
  healthScore: number
  streakDays: number
  avgSleep: number
  calsToday: number
  workoutsPerDay: { label: string; done: boolean }[]
  sleep7: { label: string; value: number }[]
  nutritionToday: { protein: number; carbs: number; fat: number; calories: number }
}) {
  const calorieGoal = 2200
  const remaining = Math.max(calorieGoal - calsToday, 0)

  return (
    <View className="gap-4">
      <View className="rounded-2xl bg-[#1C1C1E] p-4">
        <View className="flex-row items-center justify-between">
          <View>
            <Text className="text-sm text-gray-300">Health Score</Text>
            <Text className="mt-1 text-4xl font-bold text-white">{healthScore}</Text>
          </View>
          <PieChart
            donut
            radius={52}
            innerRadius={38}
            data={[
              { value: healthScore, color: ROSE },
              { value: Math.max(100 - healthScore, 0), color: '#3A3A3C' },
            ]}
            centerLabelComponent={() => <Text className="text-white">{healthScore}</Text>}
          />
        </View>
        <View className="mt-4 flex-row justify-between">
          <MiniStat label="Streak days" value={String(streakDays)} />
          <MiniStat label="Avg sleep" value={`${avgSleep.toFixed(1)}h`} />
          <MiniStat label="Cals today" value={String(calsToday)} />
        </View>
      </View>

      <View className="rounded-2xl bg-white p-4">
        <Text className="mb-3 text-base font-semibold text-black">Weekly workout grid</Text>
        <View className="flex-row justify-between">
          {workoutsPerDay.map((d) => (
            <View key={d.label} className="items-center">
              <Canvas style={{ width: 24, height: 24 }}>
                <Circle cx={12} cy={12} r={10} color={d.done ? ROSE : '#E5E7EB'} />
                {!d.done ? <Circle cx={12} cy={12} r={8.5} color="#FFFFFF" /> : null}
              </Canvas>
              <Text className="mt-1 text-xs text-gray-500">{d.label}</Text>
            </View>
          ))}
        </View>
      </View>

      <View className="rounded-2xl bg-white p-4">
        <Text className="mb-3 text-base font-semibold text-black">Sleep (last 7 days)</Text>
        <BarChart
          data={sleep7.map((d) => ({
            value: d.value,
            label: d.label,
            frontColor: d.value < 6 ? '#EF4444' : d.value < 7 ? '#F59E0B' : '#22C55E',
          }))}
          barBorderRadius={8}
          noOfSections={5}
          maxValue={10}
          yAxisTextStyle={{ color: '#9CA3AF', fontSize: 11 }}
          xAxisLabelTextStyle={{ color: '#9CA3AF', fontSize: 11 }}
          isAnimated
          rulesType="solid"
          showReferenceLine1
          referenceLine1Position={8}
          referenceLine1Config={{ color: '#9CA3AF', labelText: 'Goal' }}
        />
      </View>

      <View className="rounded-2xl bg-white p-4">
        <Text className="mb-3 text-base font-semibold text-black">Calories</Text>
        <View className="items-center">
          <PieChart
            donut
            radius={68}
            innerRadius={48}
            data={[
              { value: calsToday, color: ROSE },
              { value: remaining, color: '#E5E7EB' },
            ]}
            centerLabelComponent={() => (
              <View className="items-center">
                <Text className="text-sm text-gray-500">kcal</Text>
                <Text className="text-xs text-gray-700">{`${calsToday} / ${calorieGoal}`}</Text>
              </View>
            )}
          />
        </View>
        <Text className="mt-3 text-center text-sm text-gray-700">{`${calsToday} / ${calorieGoal} kcal`}</Text>

        <View className="mt-4">
          <BarChart
            horizontal
            data={[
              { value: nutritionToday.protein, label: 'Protein', frontColor: '#E85D75' },
              { value: nutritionToday.carbs, label: 'Carbs', frontColor: '#7F77DD' },
              { value: nutritionToday.fat, label: 'Fat', frontColor: '#EF9F27' },
            ]}
            barBorderRadius={8}
            yAxisTextStyle={{ color: '#6B7280' }}
            xAxisColor="transparent"
            yAxisColor="transparent"
          />
        </View>
      </View>
    </View>
  )
}

function SleepTab({ sleep14, sleepLogs }: { sleep14: { label: string; value: number }[]; sleepLogs: HealthLog[] }) {
  const avg = sleep14.reduce((s, d) => s + d.value, 0) / Math.max(sleep14.filter((d) => d.value > 0).length, 1)
  return (
    <View className="gap-4">
      <View className="rounded-2xl bg-white p-4">
        <Text className="text-3xl font-bold text-black">{`${avg.toFixed(1)}h average this week`}</Text>
        <View className="mt-3 rounded-xl bg-rose-50 p-2">
          <LineChart
            data={sleep14.map((d) => ({ value: d.value, label: d.label }))}
            color={ROSE}
            thickness={3}
            curved
            areaChart
            startFillColor="#FCE7F3"
            endFillColor="#FFFFFF"
            startOpacity={0.35}
            endOpacity={0.05}
            hideDataPoints={false}
            dataPointsColor={ROSE}
            noOfSections={5}
            maxValue={10}
            rulesColor="#F3F4F6"
            yAxisTextStyle={{ color: '#9CA3AF' }}
            xAxisLabelTextStyle={{ color: '#9CA3AF' }}
            showReferenceLine1
            referenceLine1Position={7}
            showReferenceLine2
            referenceLine2Position={9}
          />
        </View>
      </View>

      <FlatList
        data={sleepLogs}
        keyExtractor={(item) => item.id}
        scrollEnabled={false}
        renderItem={({ item }) => {
          const v = (item.value as { bedtime?: string; wakeTime?: string; hoursSlept?: number; quality?: number } | undefined) ?? {}
          const quality = v.quality ?? 0
          return (
            <View className="mb-2 rounded-xl bg-white p-3">
              <Text className="font-semibold text-gray-900">{format(new Date(item.logged_at), 'EEE, d MMM')}</Text>
              <Text className="text-sm text-gray-600">{`${v.bedtime ?? '--'} - ${v.wakeTime ?? '--'}`}</Text>
              <View className="mt-2 flex-row items-center justify-between">
                <Text className="rounded-full bg-rose-100 px-2 py-1 text-xs text-rose-700">{`${(v.hoursSlept ?? 0).toFixed(1)}h`}</Text>
                <Text className="text-amber-500">{'★'.repeat(quality)}{'☆'.repeat(Math.max(5 - quality, 0))}</Text>
              </View>
            </View>
          )
        }}
      />
    </View>
  )
}

function WorkoutTab({
  weeks8,
  workoutLogs,
  onDelete,
}: {
  weeks8: { label: string; value: number }[]
  workoutLogs: HealthLog[]
  onDelete: (id: string) => void
}) {
  return (
    <View className="gap-4">
      <View className="rounded-2xl bg-white p-4">
        <Text className="mb-3 text-base font-semibold text-black">Workouts per week</Text>
        <BarChart
          data={weeks8.map((w) => ({ value: w.value, label: w.label, frontColor: ROSE }))}
          barBorderRadius={10}
          yAxisTextStyle={{ color: '#9CA3AF' }}
          xAxisLabelTextStyle={{ color: '#9CA3AF', fontSize: 10 }}
          noOfSections={4}
          isAnimated
        />
      </View>
      <FlatList
        data={workoutLogs}
        keyExtractor={(item) => item.id}
        scrollEnabled={false}
        renderItem={({ item }) => {
          const v = (item.value as { workoutType?: string; durationMinutes?: number; exercises?: WorkoutExercise[]; notes?: string } | undefined) ?? {}
          return (
            <Swipeable
              renderRightActions={() => (
                <Pressable
                  onPress={() =>
                    Alert.alert('Delete workout?', 'This action cannot be undone.', [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => onDelete(item.id) },
                    ])
                  }
                  className="mb-2 w-20 items-center justify-center rounded-xl bg-red-500"
                >
                  <Ionicons name="trash-outline" size={18} color="#FFF" />
                </Pressable>
              )}
            >
              <View className="mb-2 rounded-xl bg-white p-3">
                <Text className="rounded-full bg-rose-100 px-2 py-1 text-xs text-rose-700 self-start">
                  {v.workoutType ?? 'Workout'}
                </Text>
                <Text className="mt-1 text-xs text-gray-500">{format(new Date(item.logged_at), 'EEE, d MMM · p')}</Text>
                <Text className="mt-2 text-sm text-gray-700">{`${v.durationMinutes ?? 0} min · ${v.exercises?.length ?? 0} exercises`}</Text>
                {v.notes ? <Text className="mt-1 text-sm text-gray-500">{v.notes}</Text> : null}
              </View>
            </Swipeable>
          )
        }}
      />
    </View>
  )
}

function NutritionTab({
  calories14,
  nutritionToday,
  groupedMeals,
}: {
  calories14: { label: string; value: number }[]
  nutritionToday: { protein: number; carbs: number; fat: number; calories: number }
  groupedMeals: { mealType: string; items: HealthLog[] }[]
}) {
  return (
    <View className="gap-4">
      <View className="rounded-2xl bg-white p-4">
        <Text className="mb-3 text-base font-semibold text-black">Today's macros</Text>
        <View className="items-center">
          <PieChart
            donut
            radius={64}
            innerRadius={40}
            data={[
              { value: nutritionToday.protein || 1, color: '#E85D75', text: 'Protein' },
              { value: nutritionToday.carbs || 1, color: '#7F77DD', text: 'Carbs' },
              { value: nutritionToday.fat || 1, color: '#EF9F27', text: 'Fat' },
            ]}
          />
        </View>
      </View>

      <View className="rounded-2xl bg-white p-4">
        <Text className="mb-3 text-base font-semibold text-black">Calories (14 days)</Text>
        <LineChart
          data={calories14.map((d) => ({ value: d.value, label: d.label }))}
          curved
          color={ROSE}
          thickness={3}
          areaChart
          startFillColor="#FCE7F3"
          endFillColor="#FFFFFF"
          startOpacity={0.35}
          endOpacity={0.05}
          showReferenceLine1
          referenceLine1Position={2200}
          referenceLine1Config={{ color: '#9CA3AF', labelText: 'Goal' }}
        />
      </View>

      {groupedMeals.map((group) => (
        <View key={group.mealType} className="rounded-2xl bg-white p-4">
          <Text className="mb-2 text-base font-semibold text-black">{group.mealType}</Text>
          {group.items.length === 0 ? <Text className="text-sm text-gray-400">No logs yet</Text> : null}
          {group.items.map((meal) => {
            const v = (meal.value as { totalCalories?: number; foods?: MealFood[] } | undefined) ?? {}
            return (
              <View key={meal.id} className="mb-2 rounded-lg bg-gray-50 p-2">
                <Text className="text-sm text-gray-700">{`${v.totalCalories ?? 0} kcal`}</Text>
                <Text className="text-xs text-gray-500">{(v.foods ?? []).map((f) => f.name).join(', ')}</Text>
              </View>
            )
          })}
        </View>
      ))}
    </View>
  )
}

function CardioTab({ logs }: { logs: HealthLog[] }) {
  return (
    <View className="rounded-2xl bg-white p-4">
      <Text className="text-base font-semibold text-black">Cardio logs</Text>
      {logs.length === 0 ? <Text className="mt-2 text-sm text-gray-400">No cardio logs yet.</Text> : null}
      {logs.map((l) => (
        <View key={l.id} className="mt-2 rounded-lg bg-gray-50 p-2">
          <Text className="text-sm text-gray-700">{format(new Date(l.logged_at), 'EEE, d MMM · p')}</Text>
          <Text className="text-xs text-gray-500">{JSON.stringify(l.value)}</Text>
        </View>
      ))}
    </View>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text className="text-xs text-gray-400">{label}</Text>
      <Text className="text-base font-semibold text-white">{value}</Text>
    </View>
  )
}

function ActionSheet({
  open,
  onClose,
  onPick,
}: {
  open: boolean
  onClose: () => void
  onPick: (value: 'workout' | 'sleep' | 'meal') => void
}) {
  return (
    <Modal isVisible={open} onBackdropPress={onClose} style={{ justifyContent: 'flex-end', margin: 0 }}>
      <View className="rounded-t-3xl bg-white p-5">
        <Text className="text-lg font-semibold text-black">What do you want to log?</Text>
        <View className="mt-3 gap-2">
          <SheetButton label="Workout" onPress={() => onPick('workout')} />
          <SheetButton label="Sleep" onPress={() => onPick('sleep')} />
          <SheetButton label="Meal" onPress={() => onPick('meal')} />
        </View>
      </View>
    </Modal>
  )
}

function WorkoutSheet({
  open,
  onClose,
  onSave,
}: {
  open: boolean
  onClose: () => void
  onSave: (value: Record<string, unknown>) => void
}) {
  const types = ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Full Body']
  const [workoutType, setWorkoutType] = useState('Chest')
  const [duration, setDuration] = useState(45)
  const [notes, setNotes] = useState('')
  const [exercises, setExercises] = useState<WorkoutExercise[]>([{ name: '', sets: '', reps: '', weight: '' }])

  return (
    <Modal isVisible={open} onBackdropPress={onClose} style={{ justifyContent: 'flex-end', margin: 0 }}>
      <View className="max-h-[85%] rounded-t-3xl bg-white p-5">
        <Text className="text-lg font-semibold text-black">Log workout</Text>
        <ScrollView className="mt-3">
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-2">
              {types.map((t) => (
                <Pressable
                  key={t}
                  onPress={() => setWorkoutType(t)}
                  className="rounded-full px-3 py-2"
                  style={{ backgroundColor: workoutType === t ? ROSE : '#F3F4F6' }}
                >
                  <Text style={{ color: workoutType === t ? '#FFF' : '#374151' }}>{t}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>

          <Text className="mt-4 text-sm text-gray-600">Duration</Text>
          <Text className="text-3xl font-bold text-black">{duration} min</Text>
          <Slider
            minimumValue={15}
            maximumValue={180}
            step={15}
            value={duration}
            minimumTrackTintColor={ROSE}
            onValueChange={(v) => setDuration(v)}
          />

          <Text className="mt-4 text-sm font-semibold text-black">Exercises</Text>
          {exercises.map((ex, idx) => (
            <View key={`${idx}-${ex.name}`} className="mt-2 rounded-xl bg-gray-50 p-2">
              <TextInput
                placeholder="Exercise name"
                value={ex.name}
                onChangeText={(v) =>
                  setExercises((prev) => prev.map((item, i) => (i === idx ? { ...item, name: v } : item)))
                }
                className="mb-2 rounded-lg border border-gray-200 bg-white px-3 py-2"
              />
              <View className="flex-row gap-2">
                <TextInput
                  placeholder="Sets"
                  keyboardType="number-pad"
                  value={ex.sets}
                  onChangeText={(v) =>
                    setExercises((prev) => prev.map((item, i) => (i === idx ? { ...item, sets: v } : item)))
                  }
                  className="flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2"
                />
                <TextInput
                  placeholder="Reps"
                  keyboardType="number-pad"
                  value={ex.reps}
                  onChangeText={(v) =>
                    setExercises((prev) => prev.map((item, i) => (i === idx ? { ...item, reps: v } : item)))
                  }
                  className="flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2"
                />
                <TextInput
                  placeholder="Weight"
                  keyboardType="number-pad"
                  value={ex.weight}
                  onChangeText={(v) =>
                    setExercises((prev) => prev.map((item, i) => (i === idx ? { ...item, weight: v } : item)))
                  }
                  className="flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2"
                />
              </View>
            </View>
          ))}
          <Pressable
            onPress={() => setExercises((prev) => [...prev, { name: '', sets: '', reps: '', weight: '' }])}
            className="mt-2 rounded-xl border border-dashed border-gray-300 p-3"
          >
            <Text className="text-center text-gray-600">+ Add row</Text>
          </Pressable>

          <TextInput
            placeholder="Notes"
            value={notes}
            onChangeText={setNotes}
            multiline
            className="mt-3 min-h-20 rounded-xl border border-gray-200 px-3 py-2"
          />

          <Pressable
            onPress={() =>
              onSave({
                workoutType,
                durationMinutes: duration,
                exercises,
                notes,
                loggedAt: new Date().toISOString(),
              })
            }
            className="mt-4 rounded-xl p-3"
            style={{ backgroundColor: ROSE }}
          >
            <Text className="text-center font-semibold text-white">Save workout</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  )
}

function SleepSheet({
  open,
  onClose,
  onSave,
}: {
  open: boolean
  onClose: () => void
  onSave: (value: Record<string, unknown>) => void
}) {
  const [bedtime, setBedtime] = useState(new Date())
  const [wakeTime, setWakeTime] = useState(new Date())
  const [quality, setQuality] = useState(3)
  const diff = Math.max(0, (wakeTime.getTime() - bedtime.getTime()) / (1000 * 60 * 60))
  const hours = diff > 0 ? diff : diff + 24

  return (
    <Modal isVisible={open} onBackdropPress={onClose} style={{ justifyContent: 'flex-end', margin: 0 }}>
      <View className="rounded-t-3xl bg-white p-5">
        <Text className="text-lg font-semibold text-black">Log sleep</Text>
        <Text className="mt-3 text-sm text-gray-600">Bedtime</Text>
        <DateTimePicker value={bedtime} mode="time" onChange={(_, d) => d && setBedtime(d)} />
        <Text className="mt-2 text-sm text-gray-600">Wake time</Text>
        <DateTimePicker value={wakeTime} mode="time" onChange={(_, d) => d && setWakeTime(d)} />
        <Text className="mt-3 text-base text-gray-800">{`That's ${hours.toFixed(1)} hours`}</Text>
        <View className="mt-3 flex-row">
          {[1, 2, 3, 4, 5].map((s) => (
            <Pressable key={s} onPress={() => setQuality(s)}>
              <Ionicons name={s <= quality ? 'star' : 'star-outline'} size={28} color="#F59E0B" />
            </Pressable>
          ))}
        </View>
        <Pressable
          onPress={() =>
            onSave({
              bedtime: format(bedtime, 'HH:mm'),
              wakeTime: format(wakeTime, 'HH:mm'),
              hoursSlept: Number(hours.toFixed(2)),
              quality,
            })
          }
          className="mt-4 rounded-xl p-3"
          style={{ backgroundColor: ROSE }}
        >
          <Text className="text-center font-semibold text-white">Save sleep</Text>
        </Pressable>
      </View>
    </Modal>
  )
}

function MealSheet({
  open,
  onClose,
  onSave,
}: {
  open: boolean
  onClose: () => void
  onSave: (value: Record<string, unknown>) => void
}) {
  const [mealType, setMealType] = useState('Breakfast')
  const [foods, setFoods] = useState<MealFood[]>([
    { name: '', calories: '', protein: '', carbs: '', fat: '' },
  ])
  const mealTypes = ['Breakfast', 'Lunch', 'Dinner', 'Snack']
  const total = foods.reduce((s, f) => s + Number(f.calories || 0), 0)

  return (
    <Modal isVisible={open} onBackdropPress={onClose} style={{ justifyContent: 'flex-end', margin: 0 }}>
      <View className="max-h-[85%] rounded-t-3xl bg-white p-5">
        <Text className="text-lg font-semibold text-black">Log meal</Text>
        <ScrollView className="mt-3">
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-2">
              {mealTypes.map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setMealType(m)}
                  className="rounded-full px-3 py-2"
                  style={{ backgroundColor: mealType === m ? ROSE : '#F3F4F6' }}
                >
                  <Text style={{ color: mealType === m ? '#FFF' : '#374151' }}>{m}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>

          {foods.map((food, idx) => (
            <View key={`${idx}-${food.name}`} className="mt-3 rounded-xl bg-gray-50 p-2">
              <TextInput
                placeholder="Food name"
                value={food.name}
                onChangeText={(v) => setFoods((prev) => prev.map((f, i) => (i === idx ? { ...f, name: v } : f)))}
                className="mb-2 rounded-lg border border-gray-200 bg-white px-3 py-2"
              />
              <TextInput
                placeholder="Calories"
                keyboardType="number-pad"
                value={food.calories}
                onChangeText={(v) =>
                  setFoods((prev) => prev.map((f, i) => (i === idx ? { ...f, calories: v } : f)))
                }
                className="mb-2 rounded-lg border border-gray-200 bg-white px-3 py-2"
              />
              <View className="flex-row gap-2">
                <TextInput
                  placeholder="P"
                  keyboardType="number-pad"
                  value={food.protein}
                  onChangeText={(v) =>
                    setFoods((prev) => prev.map((f, i) => (i === idx ? { ...f, protein: v } : f)))
                  }
                  className="flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2"
                />
                <TextInput
                  placeholder="C"
                  keyboardType="number-pad"
                  value={food.carbs}
                  onChangeText={(v) => setFoods((prev) => prev.map((f, i) => (i === idx ? { ...f, carbs: v } : f)))}
                  className="flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2"
                />
                <TextInput
                  placeholder="F"
                  keyboardType="number-pad"
                  value={food.fat}
                  onChangeText={(v) => setFoods((prev) => prev.map((f, i) => (i === idx ? { ...f, fat: v } : f)))}
                  className="flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2"
                />
              </View>
            </View>
          ))}
          <Pressable
            onPress={() => setFoods((prev) => [...prev, { name: '', calories: '', protein: '', carbs: '', fat: '' }])}
            className="mt-2 rounded-xl border border-dashed border-gray-300 p-3"
          >
            <Text className="text-center text-gray-600">+ Add food</Text>
          </Pressable>
          <Text className="mt-3 text-base font-semibold text-black">{`Total calories: ${total}`}</Text>
          <Pressable
            onPress={() => onSave({ mealType, foods, totalCalories: total })}
            className="mt-4 rounded-xl p-3"
            style={{ backgroundColor: ROSE }}
          >
            <Text className="text-center font-semibold text-white">Save meal</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  )
}

function SheetButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} className="rounded-xl bg-gray-100 p-3">
      <Text className="text-gray-800">{label}</Text>
    </Pressable>
  )
}

