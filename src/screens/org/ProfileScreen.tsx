import { useState, useEffect } from 'react'
import {
  View, Text, TouchableOpacity, StyleSheet,
  Alert, Modal, TextInput, ActivityIndicator, ScrollView, Image,
} from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import { useAuth } from '../../context/AuthContext'
import { useLanguage } from '../../i18n/LanguageContext'
import LanguageSelector from '../../components/LanguageSelector'
import api from '../../api/axios'

function Field({ label, value, onChangeText, placeholder, secureTextEntry }: {
  label: string; value: string; onChangeText: (v: string) => void;
  placeholder?: string; secureTextEntry?: boolean
}) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={s.fieldLabel}>{label}</Text>
      <TextInput
        style={s.fieldInput} value={value} onChangeText={onChangeText}
        placeholder={placeholder} placeholderTextColor="#9CA3AF"
        secureTextEntry={secureTextEntry} autoCapitalize="none"
      />
    </View>
  )
}

export default function ProfileScreen() {
  const { fullName, orgName, role, logout } = useAuth()
  const { tr } = useLanguage()

  const [profilePicUrl, setProfilePicUrl] = useState<string | null>(null)
  const [uploadingPic, setUploadingPic] = useState(false)
  const [showEdit, setShowEdit] = useState(false)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)
  const [showPwd, setShowPwd] = useState(false)
  const [oldPwd, setOldPwd] = useState('')
  const [newPwd, setNewPwd] = useState('')
  const [confirmPwd, setConfirmPwd] = useState('')
  const [savingPwd, setSavingPwd] = useState(false)

  useEffect(() => {
    api.get('/auth/me/').then(r => {
      if (r.data.profile_pic_url) setProfilePicUrl(r.data.profile_pic_url)
    }).catch(() => {})
  }, [])

  async function handlePickPhoto() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!perm.granted) {
      Alert.alert(tr('permissionNeeded'), tr('permissionMsg'))
      return
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true, aspect: [1, 1], quality: 0.7,
    })
    if (result.canceled) return
    const asset = result.assets[0]
    const formData = new FormData()
    formData.append('profile_pic', { uri: asset.uri, type: asset.mimeType ?? 'image/jpeg', name: 'profile.jpg' } as any)
    setUploadingPic(true)
    try {
      const res = await api.patch('/auth/me/', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      setProfilePicUrl(res.data.profile_pic_url)
      Alert.alert('✓ ' + tr('done'), tr('profilePicUpdated'))
    } catch {
      Alert.alert(tr('error'), tr('couldNotUploadPhoto'))
    } finally {
      setUploadingPic(false)
    }
  }

  function openEdit() {
    const parts = (fullName ?? '').split(' ')
    setFirstName(parts[0] ?? '')
    setLastName(parts.slice(1).join(' '))
    setPhone('')
    setShowEdit(true)
  }

  async function handleSaveProfile() {
    if (!firstName.trim()) { Alert.alert(tr('required'), tr('firstNameRequired')); return }
    setSavingProfile(true)
    try {
      await api.patch('/auth/me/', {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        ...(phone.trim() ? { phone: phone.trim() } : {}),
      })
      Alert.alert('✓ ' + tr('done'), tr('profileUpdatedSuccess'))
      setShowEdit(false)
    } catch (err: any) {
      const d = err?.response?.data
      Alert.alert(tr('error'), typeof d === 'object' ? JSON.stringify(d) : d ?? tr('error'))
    } finally {
      setSavingProfile(false)
    }
  }

  async function handleChangePassword() {
    if (!oldPwd || !newPwd || !confirmPwd) { Alert.alert(tr('required'), tr('fillCredentialsAlert')); return }
    if (newPwd !== confirmPwd) { Alert.alert(tr('mismatch'), tr('passwordsMismatch')); return }
    if (newPwd.length < 8) { Alert.alert(tr('tooShort'), tr('passwordTooShort')); return }
    setSavingPwd(true)
    try {
      await api.post('/auth/change-password/', { old_password: oldPwd, new_password: newPwd, confirm_password: confirmPwd })
      Alert.alert('✓ ' + tr('done'), tr('passwordChangedSuccess'))
      setShowPwd(false)
      setOldPwd(''); setNewPwd(''); setConfirmPwd('')
    } catch (err: any) {
      const d = err?.response?.data
      Alert.alert(tr('error'), typeof d === 'object' ? JSON.stringify(d) : d ?? tr('error'))
    } finally {
      setSavingPwd(false)
    }
  }

  function confirmLogout() {
    Alert.alert(tr('confirmLogout'), tr('areYouSure'), [
      { text: tr('cancel'), style: 'cancel' },
      { text: tr('logout'), style: 'destructive', onPress: logout },
    ])
  }

  const initials = (orgName ?? fullName ?? 'U').slice(0, 2).toUpperCase()

  return (
    <ScrollView style={s.root} contentContainerStyle={{ paddingBottom: 40 }}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={handlePickPhoto} disabled={uploadingPic} style={s.avatarWrap}>
          {profilePicUrl
            ? <Image source={{ uri: profilePicUrl }} style={s.avatarImg} />
            : <View style={s.avatar}><Text style={s.avatarText}>{initials}</Text></View>
          }
          <View style={s.cameraChip}>
            {uploadingPic ? <ActivityIndicator color="#fff" size="small" /> : <Text style={{ fontSize: 14 }}>📷</Text>}
          </View>
        </TouchableOpacity>
        <Text style={s.name}>{fullName ?? '—'}</Text>
        {orgName ? <Text style={s.org}>{orgName}</Text> : null}
        <View style={s.roleBadge}>
          <Text style={s.roleText}>{role?.replace('_', ' ').toUpperCase()}</Text>
        </View>
      </View>

      {/* Actions */}
      <View style={s.section}>
        <TouchableOpacity style={s.menuItem} onPress={openEdit}>
          <View style={[s.menuIcon, { backgroundColor: '#EEF2FF' }]}><Text>✏️</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={s.menuTitle}>{tr('editProfile')}</Text>
            <Text style={s.menuSub}>{tr('updateNamePhone')}</Text>
          </View>
          <Text style={s.menuChevron}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity style={s.menuItem} onPress={() => setShowPwd(true)}>
          <View style={[s.menuIcon, { backgroundColor: '#FEF3C7' }]}><Text>🔒</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={s.menuTitle}>{tr('changePassword')}</Text>
            <Text style={s.menuSub}>{tr('updateAccountPassword')}</Text>
          </View>
          <Text style={s.menuChevron}>›</Text>
        </TouchableOpacity>

        <LanguageSelector />
      </View>

      <View style={s.section}>
        <TouchableOpacity style={s.logoutBtn} onPress={confirmLogout}>
          <Text style={s.logoutText}>{tr('logout')}</Text>
        </TouchableOpacity>
      </View>

      {/* Edit Profile Modal */}
      <Modal visible={showEdit} animationType="slide" transparent onRequestClose={() => setShowEdit(false)}>
        <View style={s.overlay}>
          <View style={s.modal}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>{tr('editProfile')}</Text>
              <TouchableOpacity onPress={() => setShowEdit(false)}>
                <Text style={{ fontSize: 20, color: '#9CA3AF' }}>✕</Text>
              </TouchableOpacity>
            </View>
            <Field label={tr('firstName')}   value={firstName}   onChangeText={setFirstName}   placeholder={tr('firstNamePh')} />
            <Field label={tr('lastName')}    value={lastName}    onChangeText={setLastName}    placeholder={tr('lastNamePh')} />
            <Field label={tr('phoneNumber')} value={phone}       onChangeText={setPhone}       placeholder={tr('phoneNumberPh')} />
            <TouchableOpacity style={[s.saveBtn, savingProfile && { opacity: 0.6 }]} onPress={handleSaveProfile} disabled={savingProfile}>
              {savingProfile ? <ActivityIndicator color="#fff" /> : <Text style={s.saveBtnText}>{tr('saveChanges')}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Change Password Modal */}
      <Modal visible={showPwd} animationType="slide" transparent onRequestClose={() => setShowPwd(false)}>
        <View style={s.overlay}>
          <View style={s.modal}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>{tr('changePassword')}</Text>
              <TouchableOpacity onPress={() => setShowPwd(false)}>
                <Text style={{ fontSize: 20, color: '#9CA3AF' }}>✕</Text>
              </TouchableOpacity>
            </View>
            <Field label={tr('currentPassword')}    value={oldPwd}      onChangeText={setOldPwd}      placeholder={tr('currentPasswordPh')}     secureTextEntry />
            <Field label={tr('newPassword')}        value={newPwd}      onChangeText={setNewPwd}      placeholder={tr('newPasswordPh')}          secureTextEntry />
            <Field label={tr('confirmNewPassword')} value={confirmPwd}  onChangeText={setConfirmPwd}  placeholder={tr('confirmNewPasswordPh')}   secureTextEntry />
            <TouchableOpacity style={[s.saveBtn, savingPwd && { opacity: 0.6 }]} onPress={handleChangePassword} disabled={savingPwd}>
              {savingPwd ? <ActivityIndicator color="#fff" /> : <Text style={s.saveBtnText}>{tr('updatePasswordBtn')}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  )
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F9FAFB' },
  header: { backgroundColor: '#1B5C28', paddingTop: 60, paddingBottom: 32, alignItems: 'center' },
  avatarWrap: { position: 'relative', marginBottom: 12 },
  avatar: { width: 88, height: 88, borderRadius: 44, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  avatarImg: { width: 88, height: 88, borderRadius: 44, borderWidth: 3, borderColor: '#fff' },
  avatarText: { fontSize: 32, fontWeight: '800', color: '#1B5C28' },
  cameraChip: { position: 'absolute', bottom: 0, right: 0, backgroundColor: '#1B5C28', borderRadius: 14, width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  name: { color: '#fff', fontSize: 18, fontWeight: '700' },
  org: { color: '#a5d6a7', fontSize: 14, marginTop: 4 },
  roleBadge: { marginTop: 8, backgroundColor: '#ffffff30', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
  roleText: { color: '#fff', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  section: { padding: 16, marginTop: 12 },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 8, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 },
  menuIcon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  menuTitle: { fontSize: 14, fontWeight: '700', color: '#111827' },
  menuSub: { fontSize: 12, color: '#9CA3AF', marginTop: 1 },
  menuChevron: { fontSize: 22, color: '#D1D5DB' },
  logoutBtn: { backgroundColor: '#FEE2E2', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  logoutText: { color: '#DC2626', fontWeight: '700', fontSize: 15 },
  overlay: { flex: 1, backgroundColor: '#00000060', justifyContent: 'flex-end' },
  modal: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#111827' },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#6B7280', marginBottom: 6, textTransform: 'uppercase' },
  fieldInput: { borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 11, fontSize: 14, color: '#111827', backgroundColor: '#F9FAFB' },
  saveBtn: { backgroundColor: '#1B5C28', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
})
