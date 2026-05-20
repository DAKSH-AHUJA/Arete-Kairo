import { Ionicons } from '@expo/vector-icons'
import { Link } from 'expo-router'
import { useMemo, useState } from 'react'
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

type Strength = 'weak' | 'medium' | 'strong'

function getPasswordStrength(password: string): Strength {
  let score = 0
  if (password.length >= 8) score += 1
  if (/\d/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1
  if (score <= 1) return 'weak'
  if (score === 2) return 'medium'
  return 'strong'
}

export default function SignupScreen() {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const strength = useMemo(() => getPasswordStrength(password), [password])

  const strengthColor =
    strength === 'strong' ? '#16A34A' : strength === 'medium' ? '#EAB308' : '#DC2626'
  const strengthWidth = strength === 'strong' ? '100%' : strength === 'medium' ? '66%' : '33%'

  const validate = () => {
    if (!fullName.trim() || !email.trim() || !password || !confirmPassword) {
      setError('All fields are required.')
      return false
    }
    if (!email.includes('@')) {
      setError('Please enter a valid email address.')
      return false
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return false
    }
    setError(null)
    return true
  }

  const onSubmit = async () => {
    if (!validate()) return
    setLoading(true)
    setError(null)
    setSuccess(false)

    const { error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
        },
      },
    })

    setLoading(false)
    if (signUpError) {
      setError(signUpError.message)
      return
    }
    setSuccess(true)
  }

  const onResend = async () => {
    setError(null)
    const { error: resendError } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
    })
    if (resendError) {
      setError(resendError.message)
    }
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
              <Text className="mb-1 text-sm font-medium text-gray-700">Full Name</Text>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="Your name"
                className="rounded-xl border border-gray-200 px-4 py-3 text-base text-black"
              />
            </View>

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
                  placeholder="Create a password"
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
              <View className="mt-2 h-2 w-full rounded-full bg-gray-200">
                <View className="h-2 rounded-full" style={{ width: strengthWidth, backgroundColor: strengthColor }} />
              </View>
              <Text className="mt-1 text-xs capitalize" style={{ color: strengthColor }}>
                {strength}
              </Text>
            </View>

            <View>
              <Text className="mb-1 text-sm font-medium text-gray-700">Confirm Password</Text>
              <View className="flex-row items-center rounded-xl border border-gray-200 px-3">
                <TextInput
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                  placeholder="Confirm your password"
                  className="flex-1 py-3 text-base text-black"
                />
                <Pressable onPress={() => setShowConfirmPassword((p) => !p)} hitSlop={10}>
                  <Ionicons
                    name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color="#6B7280"
                  />
                </Pressable>
              </View>
              {confirmPassword.length > 0 && password !== confirmPassword ? (
                <Text className="mt-1 text-xs text-red-500">Passwords do not match.</Text>
              ) : null}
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
                <Text className="text-base font-semibold text-white">Create Account</Text>
              )}
            </Pressable>

            {error ? <Text className="text-sm text-red-500">{error}</Text> : null}

            {success ? (
              <View className="rounded-xl border border-purple-200 bg-purple-50 p-3">
                <Text className="text-sm text-purple-900">Check your email to verify your account.</Text>
                <Pressable onPress={onResend}>
                  <Text className="mt-2 text-sm font-semibold" style={{ color: ACCENT }}>
                    Resend email
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>

          <View className="mt-8 flex-row items-center justify-center">
            <Text className="text-sm text-gray-500">Already have an account? </Text>
            <Link href="/(auth)/login" asChild>
              <Pressable>
                <Text className="text-sm font-semibold" style={{ color: ACCENT }}>
                  Sign in
                </Text>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </TouchableWithoutFeedback>
  )
}

