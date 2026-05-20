import { differenceInHours } from 'date-fns'

export type HomeAlertsInput = {
  todosDueToday: number
  incompleteHabits: number
  lastSleepHours: number
}

export function getActiveAlertsCount(input: HomeAlertsInput): number {
  let count = 0
  if (input.todosDueToday > 0) count += 1
  if (input.incompleteHabits > 0) count += 1
  if (input.lastSleepHours > 0 && input.lastSleepHours < 6) count += 1
  return count
}

export function getTimeAgoLabel(dateIso: string): string {
  const hrs = Math.max(1, differenceInHours(new Date(), new Date(dateIso)))
  return `${hrs}h ago`
}

