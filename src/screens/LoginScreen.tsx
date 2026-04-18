import { useState } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Image,
  ActivityIndicator, KeyboardAvoidingView, Platform, Alert, ScrollView,
} from 'react-native'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../i18n/LanguageContext'
import { LANGUAGES } from '../i18n/translations'

const logo = require('../logo2.jpeg')

const GREEN      = '#1B5C28'
const GREEN_DARK = '#0d3d14'
const GOLD       = '#F5C518'

export default function LoginScreen() {
  const { login } = useAuth()
  const { lang, setLang, tr } = useLanguage()
  const [credential, setCredential] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  async function handleLogin() {
    if (!credential.trim() || !password) {
      Alert.alert(tr('required'), tr('fillCredentials'))
      return
    }
    setLoading(true)
    try {
      await login(credential.trim(), password)
    } catch (err: any) {
      const msg = err?.response?.data?.detail || err?.message || tr('loginFailedMsg')
      Alert.alert(tr('loginFailed'), msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          {/* Logo */}
          <View style={styles.logoWrap}>
            <Image source={logo} style={styles.logo} resizeMode="contain" />
          </View>

          {/* Brand */}
          <Text style={styles.title}>Marocsie Delivery</Text>
          <Text style={styles.subtitle}>{tr('signInToContinue')}</Text>

          {/* Language switcher */}
          <View style={styles.langRow}>
            {LANGUAGES.map(l => (
              <TouchableOpacity
                key={l.code}
                onPress={() => setLang(l.code)}
                style={[styles.langBtn, lang === l.code && styles.langBtnActive]}
                activeOpacity={0.8}
              >
                <Text style={[styles.langBtnText, lang === l.code && styles.langBtnTextActive]}>
                  {l.nativeLabel}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Credential */}
          <Text style={styles.label}>{tr('phoneLabel')}</Text>
          <TextInput
            style={styles.input}
            placeholder={tr('phonePlaceholder')}
            placeholderTextColor="#9CA3AF"
            value={credential}
            onChangeText={setCredential}
            autoCapitalize="none"
            keyboardType="default"
            returnKeyType="next"
          />

          {/* Password */}
          <Text style={styles.label}>{tr('password')}</Text>
          <View style={styles.passwordRow}>
            <TextInput
              style={[styles.input, { flex: 1, marginBottom: 0 }]}
              placeholder={tr('passwordPlaceholder')}
              placeholderTextColor="#9CA3AF"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              returnKeyType="done"
              onSubmitEditing={handleLogin}
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
              <Text style={styles.eyeText}>{showPassword ? '🙈' : '👁️'}</Text>
            </TouchableOpacity>
          </View>

          {/* Sign in button */}
          <TouchableOpacity
            style={[styles.btn, loading && styles.btnDisabled]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.btnText}>{tr('signInBtn')}</Text>
            }
          </TouchableOpacity>

          <Text style={styles.hint}>{tr('loginHint')}</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#c8e6c9', padding: 24 },
  card: {
    backgroundColor: '#fff', borderRadius: 20, padding: 28,
    shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 24,
    shadowOffset: { width: 0, height: 6 }, elevation: 6,
  },
  logoWrap: { alignItems: 'center', marginBottom: 16 },
  logo: { width: 120, height: 80 },
  title: { fontSize: 22, fontWeight: '800', color: GREEN, textAlign: 'center', marginBottom: 4 },
  subtitle: { fontSize: 14, color: '#6B7280', textAlign: 'center', marginBottom: 20 },
  langRow: { flexDirection: 'row', gap: 6, justifyContent: 'center', marginBottom: 24 },
  langBtn: {
    flex: 1, paddingVertical: 7, borderRadius: 8, borderWidth: 1.5,
    borderColor: '#E5E7EB', alignItems: 'center',
  },
  langBtnActive: { backgroundColor: GREEN, borderColor: GREEN },
  langBtnText: { fontSize: 12, fontWeight: '700', color: '#6B7280' },
  langBtnTextActive: { color: '#fff' },
  label: { fontSize: 12, fontWeight: '600', color: '#374151', marginBottom: 6 },
  input: {
    borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 14,
    color: '#111827', backgroundColor: '#F9FAFB', marginBottom: 16,
  },
  passwordRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, gap: 8 },
  eyeBtn: { paddingHorizontal: 8, paddingVertical: 12 },
  eyeText: { fontSize: 18 },
  btn: {
    backgroundColor: GREEN, borderRadius: 12, paddingVertical: 14,
    alignItems: 'center', marginBottom: 16, borderWidth: 2, borderColor: GOLD,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  hint: { fontSize: 11, color: '#9CA3AF', textAlign: 'center', lineHeight: 16 },
})
