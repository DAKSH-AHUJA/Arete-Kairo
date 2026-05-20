import { Ionicons } from '@expo/vector-icons'
import { Link, router } from 'expo-router'
import { useState } from 'react'
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native'

import { supabase } from '../../lib/supabase'

const ACCENT = '#7F77DD'

export default function LoginScreen() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const validate = () => {
    if (!email.trim() || !password.trim()) {
      setError('Email and password are required.')
      return false
    }
    if (!email.includes('@')) {
      setError('Please enter a valid email address.')
      return false
    }
    setError(null)
    return true
  }

  const onSubmit = async () => {
    if (!validate()) return
    setLoading(true)
    setError(null)

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    setLoading(false)
    if (signInError) {
      setError(signInError.message)
      return
    }
    router.replace('/(tabs)/')
  }

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <KeyboardAvoidingView
        className="flex-1 bg-white"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }}
          showsVerticalScrollIndicator={false}
        >
          <View className="items-center">
            <View
              className="h-16 w-16 items-center justify-center rounded-2xl"
              style={{ backgroundColor: ACCENT }}
            >
              <Text className="text-2xl font-bold text-white">LT</Text>
            </View>
            <Text className="mt-4 text-2xl font-bold text-black">LifeTracker</Text>
            <Text className="mt-1 text-sm text-gray-500">Your personal operating system</Text>
          </View>

          <View className="mt-6 gap-4">
            <View>
              <Text className="mb-1 text-sm font-medium text-gray-700">Email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="you@example.com"
                className="rounded-xl border border-gray-200 px-4 py-3 text-base text-black"
              />
            </View>

            <View>
              <Text className="mb-1 text-sm font-medium text-gray-700">Password</Text>
              <View className="flex-row items-center rounded-xl border border-gray-200 px-3">
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  placeholder="Your password"
                  className="flex-1 py-3 text-base text-black"
                />
                <Pressable onPress={() => setShowPassword((p) => !p)} hitSlop={10}>
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color="#6B7280"
                  />
                </Pressable>
              </View>
            </View>

            <Pressable
              onPress={onSubmit}
              disabled={loading}
              className="mt-1 h-12 items-center justify-center rounded-xl"
              style={{ backgroundColor: ACCENT, opacity: loading ? 0.85 : 1 }}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text className="text-base font-semibold text-white">Sign In</Text>
              )}
            </Pressable>

            {error ? <Text className="text-sm text-red-500">{error}</Text> : null}
          </View>

          <View className="mt-8 flex-row items-center justify-center">
            <Text className="text-sm text-gray-500">Don't have an account? </Text>
            <Link href="/(auth)/signup" asChild>
              <Pressable>
                <Text className="text-sm font-semibold" style={{ color: ACCENT }}>
                  Sign up
                </Text>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </TouchableWithoutFeedback>
  )
}

