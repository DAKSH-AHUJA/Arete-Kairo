export type HealthLogType = 'workout' | 'sleep' | 'meal' | 'cardio' | 'weight' | 'water' | 'mood'
export type HabitFrequency = 'daily' | 'weekly'
export type TodoTag = 'health' | 'skill' | 'work' | 'personal' | 'other'
export type TodoPriority = 'low' | 'medium' | 'high'

type BaseRow = {
  id: string
  user_id: string
  created_at: string
}

export interface HealthLog {
  id: string
  user_id: string
  type: HealthLogType
  value: Record<string, unknown>
  notes: string | null
  logged_at: string
}

export interface SleepLog extends HealthLog {
  type: 'sleep'
}

export interface WorkoutLog extends HealthLog {
  type: 'workout'
}

export interface MealLog extends HealthLog {
  type: 'meal'
}

export interface SkillGoal extends BaseRow {
  title: string
  description: string | null
  category: string
  color: string
  current_percent: number
  target_description: string | null
  is_active: boolean
  updated_at: string
}

export interface SkillSession {
  id: string
  user_id: string
  skill_id: string
  duration_minutes: number
  new_percent: number | null
  notes: string | null
  logged_at: string
}

export interface Habit extends BaseRow {
  title: string
  icon: string
  color: string
  frequency: HabitFrequency
  is_active: boolean
  sort_order: number
}

export interface HabitLog extends BaseRow {
  habit_id: string
  completed_date: string
}

export interface Todo extends BaseRow {
  title: string
  tag: TodoTag
  priority: TodoPriority
  due_date: string | null
  completed: boolean
  completed_at: string | null
}

export interface Idea extends BaseRow {
  content: string
  tags: string[]
  pinned: boolean
  updated_at: string
}

export interface AIReport extends BaseRow {
  report_text: string
  data_snapshot: Record<string, unknown> | null
  weekly_score: number | null
}

