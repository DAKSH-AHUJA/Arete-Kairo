import { Ionicons } from '@expo/vector-icons'
import { Tabs } from 'expo-router'

const TAB_COLORS = {
  Home: '#7F77DD',
  Health: '#E85D75',
  Skills: '#7F77DD',
  Habits: '#1D9E75',
  Tasks: '#378ADD',
  More: '#6B7280',
} as const

type TabName = keyof typeof TAB_COLORS

function TabIcon({
  focused,
  outline,
  filled,
  label,
}: {
  focused: boolean
  outline: keyof typeof Ionicons.glyphMap
  filled: keyof typeof Ionicons.glyphMap
  label: TabName
}) {
  return <Ionicons name={focused ? filled : outline} size={22} color={focused ? TAB_COLORS[label] : '#9CA3AF'} />
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={({ route }) => {
        const title = route.name === 'index' ? 'Home' : (route.name.charAt(0).toUpperCase() + route.name.slice(1)) as TabName
        const accent = TAB_COLORS[title]
        return {
          headerShown: false,
          tabBarStyle: {
            backgroundColor: '#FFFFFF',
            borderTopWidth: 1,
            borderTopColor: '#E5E5E5',
            height: 60,
          },
          tabBarLabelStyle: {
            fontSize: 12,
            fontWeight: '600',
            marginBottom: 4,
          },
          tabBarActiveTintColor: accent,
          tabBarInactiveTintColor: '#9CA3AF',
        }
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused }) => (
            <TabIcon focused={focused} outline="home-outline" filled="home" label="Home" />
          ),
        }}
      />
      <Tabs.Screen
        name="health"
        options={{
          title: 'Health',
          tabBarIcon: ({ focused }) => (
            <TabIcon focused={focused} outline="heart-outline" filled="heart" label="Health" />
          ),
        }}
      />
      <Tabs.Screen
        name="skills"
        options={{
          title: 'Skills',
          tabBarIcon: ({ focused }) => (
            <TabIcon focused={focused} outline="trending-up-outline" filled="trending-up" label="Skills" />
          ),
        }}
      />
      <Tabs.Screen
        name="habits"
        options={{
          title: 'Habits',
          tabBarIcon: ({ focused }) => (
            <TabIcon focused={focused} outline="repeat-outline" filled="repeat" label="Habits" />
          ),
        }}
      />
      <Tabs.Screen
        name="tasks"
        options={{
          title: 'Tasks',
          tabBarIcon: ({ focused }) => (
            <TabIcon
              focused={focused}
              outline="checkmark-circle-outline"
              filled="checkmark-circle"
              label="Tasks"
            />
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'More',
          tabBarIcon: ({ focused }) => (
            <TabIcon focused={focused} outline="grid-outline" filled="grid" label="More" />
          ),
        }}
      />
    </Tabs>
  )
}

