import { useState } from 'react'
import {
  View, Text, TouchableOpacity, Modal, StyleSheet,
  TouchableWithoutFeedback,
} from 'react-native'
import { useLanguage } from '../i18n/LanguageContext'
import { LANGUAGES } from '../i18n/translations'

const GREEN = '#1B5C28'

export default function LanguageSelector() {
  const { lang, setLang, tr } = useLanguage()
  const [open, setOpen] = useState(false)
  const current = LANGUAGES.find(l => l.code === lang)!

  return (
    <>
      {/* Menu row — styled to match profile screen menu items */}
      <TouchableOpacity style={s.row} onPress={() => setOpen(true)} activeOpacity={0.7}>
        <View style={[s.icon, { backgroundColor: '#ECFDF5' }]}>
          <Text style={{ fontSize: 18 }}>🌐</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{tr('language')}</Text>
          <Text style={s.sub}>{current.nativeLabel}</Text>
        </View>
        <Text style={s.chevron}>›</Text>
      </TouchableOpacity>

      {/* Picker modal */}
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <TouchableWithoutFeedback onPress={() => setOpen(false)}>
          <View style={s.backdrop} />
        </TouchableWithoutFeedback>
        <View style={s.sheet}>
          <View style={s.handle} />
          <Text style={s.sheetTitle}>{tr('selectLanguage')}</Text>
          {LANGUAGES.map(l => (
            <TouchableOpacity
              key={l.code}
              style={s.option}
              activeOpacity={0.7}
              onPress={() => { setLang(l.code); setOpen(false) }}
            >
              <View style={{ flex: 1 }}>
                <Text style={s.optionNative}>{l.nativeLabel}</Text>
                <Text style={s.optionSub}>{l.label}</Text>
              </View>
              {lang === l.code && (
                <View style={s.check}>
                  <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>✓</Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>
      </Modal>
    </>
  )
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#fff', borderRadius: 12, padding: 14,
    marginBottom: 8,
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  icon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 14, fontWeight: '700', color: '#111827' },
  sub: { fontSize: 12, color: '#9CA3AF', marginTop: 1 },
  chevron: { fontSize: 22, color: '#D1D5DB' },

  backdrop: { flex: 1, backgroundColor: '#00000040' },
  sheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, paddingBottom: 40,
  },
  handle: {
    width: 40, height: 4, borderRadius: 2, backgroundColor: '#E5E7EB',
    alignSelf: 'center', marginBottom: 20,
  },
  sheetTitle: { fontSize: 17, fontWeight: '800', color: '#111827', marginBottom: 16 },
  option: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  optionNative: { fontSize: 15, fontWeight: '700', color: '#111827' },
  optionSub: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
  check: {
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center',
  },
})
