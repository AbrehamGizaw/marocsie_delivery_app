import React, { useEffect, useState, useCallback } from 'react'
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Alert, Modal, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform, Image,
} from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import * as Location from 'expo-location'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import type { CustomersStackParams } from '../../navigation/types'
import {
  getCustomerById, updateCustomer,
  getOrgCustomerById, updateOrgCustomer,
  getCities, getSubcities, getWoredas, getKetenas, getBlocksByKetena,
} from '../../api/customers'

type Props = NativeStackScreenProps<CustomersStackParams, 'CustomerDetail'>

type Customer = Record<string, any>
type LocationOption = { id: number; name: string }

const PAYMENT_METHODS = ['cash', 'cbe', 'telebirr', 'chapa']
const ORG_CATEGORIES = ['hotel', 'kiosk_shop', 'cafe', 'restaurant']

export default function CustomerDetailScreen({ route, navigation }: Props) {
  const { customerId, customerType, isOwn } = route.params
  const insets = useSafeAreaInsets()

  const [customer, setCustomer] = useState<Customer | null>(null)
  const [loading, setLoading] = useState(true)
  const [showEdit, setShowEdit] = useState(false)
  const [form, setForm] = useState<Record<string, any>>({})
  const [imageUri, setImageUri] = useState<string | null>(null)
  const [gettingLocation, setGettingLocation] = useState(false)
  const [saving, setSaving] = useState(false)
  const [loadingCascade, setLoadingCascade] = useState(false)

  // Location pickers
  const [cities, setCities] = useState<LocationOption[]>([])
  const [subcities, setSubcities] = useState<LocationOption[]>([])
  const [woredas, setWoredas] = useState<LocationOption[]>([])
  const [ketenas, setKetenas] = useState<LocationOption[]>([])
  const [blocks, setBlocks] = useState<LocationOption[]>([])

  const fetchCustomer = useCallback(async () => {
    setLoading(true)
    try {
      const res = customerType === 'individual'
        ? await getCustomerById(customerId)
        : await getOrgCustomerById(customerId)
      setCustomer(res.data)
    } catch {
      Alert.alert('Error', 'Could not load customer.')
      navigation.goBack()
    } finally {
      setLoading(false)
    }
  }, [customerId, customerType])

  useEffect(() => { fetchCustomer() }, [fetchCustomer])

  const openEdit = async () => {
    if (!customer) return
    setImageUri(null)
    const f: Record<string, any> = {
      first_name: customer.first_name ?? '',
      middle_name: customer.middle_name ?? '',
      last_name: customer.last_name ?? '',
      phone_number: customer.phone_number ?? '',
      reg_payment_method: customer.reg_payment_method ?? 'cash',
      reg_amount_paid: String(customer.reg_amount_paid ?? ''),
      latitude: String(customer.latitude ?? ''),
      longitude: String(customer.longitude ?? ''),
      location_source: customer.location_source ?? '',
      reg_transaction_ref: customer.reg_transaction_ref ?? '',
      city: customer.city ?? 0,
      subcity: customer.subcity ?? 0,
      woreda: customer.woreda ?? 0,
      ketena: customer.ketena ?? 0,
      block: customer.block ?? 0,
    }
    if (customerType === 'individual') {
      f.fan_no = customer.fan_no ?? ''
      f.family_size = String(customer.family_size ?? '1')
    } else {
      f.tin_no = customer.tin_no ?? ''
      f.category = customer.category ?? 'hotel'
    }
    setForm(f)
    setSubcities([])
    setWoredas([])
    setKetenas([])
    setBlocks([])

    // Load cities first, then cascade the rest in parallel
    try {
      const citiesRes = await getCities()
      setCities(citiesRes.data.results ?? citiesRes.data)
    } catch { /* ignore */ }

    if (customer.city) {
      setLoadingCascade(true)
      try {
        const [sc, wr, kt, bl] = await Promise.all([
          customer.city ? getSubcities(customer.city).then(r => r.data.results ?? r.data) : Promise.resolve([]),
          customer.subcity ? getWoredas(customer.subcity).then(r => r.data.results ?? r.data) : Promise.resolve([]),
          customer.woreda ? getKetenas(customer.woreda).then(r => r.data.results ?? r.data) : Promise.resolve([]),
          customer.ketena ? getBlocksByKetena(customer.ketena).then(r => r.data.results ?? r.data) : Promise.resolve([]),
        ])
        setSubcities(sc)
        setWoredas(wr)
        setKetenas(kt)
        setBlocks(bl)
      } catch { /* ignore */ }
      finally { setLoadingCascade(false) }
    }

    setShowEdit(true)
  }

  const onCityChange = async (id: number) => {
    setForm(f => ({ ...f, city: id, subcity: 0, woreda: 0, ketena: 0, block: 0 }))
    setSubcities([]); setWoredas([]); setKetenas([]); setBlocks([])
    if (!id) return
    try { const r = await getSubcities(id); setSubcities(r.data.results ?? r.data) } catch { }
  }

  const onSubcityChange = async (id: number) => {
    setForm(f => ({ ...f, subcity: id, woreda: 0, ketena: 0, block: 0 }))
    setWoredas([]); setKetenas([]); setBlocks([])
    if (!id) return
    try { const r = await getWoredas(id); setWoredas(r.data.results ?? r.data) } catch { }
  }

  const onWoredaChange = async (id: number) => {
    setForm(f => ({ ...f, woreda: id, ketena: 0, block: 0 }))
    setKetenas([]); setBlocks([])
    if (!id) return
    try { const r = await getKetenas(id); setKetenas(r.data.results ?? r.data) } catch { }
  }

  const onKetenaChange = async (id: number) => {
    setForm(f => ({ ...f, ketena: id, block: 0 }))
    setBlocks([])
    if (!id) return
    try { const r = await getBlocksByKetena(id); setBlocks(r.data.results ?? r.data) } catch { }
  }

  const handleGetLocation = async () => {
    setGettingLocation(true)
    try {
      const { status } = await Location.requestForegroundPermissionsAsync()
      if (status !== 'granted') { Alert.alert('Permission denied', 'Allow location access for GPS.'); return }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
      setForm(f => ({ ...f, latitude: String(loc.coords.latitude), longitude: String(loc.coords.longitude), location_source: 'gps' }))
    } catch { Alert.alert('Error', 'Could not get location.') }
    finally { setGettingLocation(false) }
  }

  const handlePickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!perm.granted) { Alert.alert('Permission needed', 'Allow photo library access.'); return }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, quality: 0.8 })
    if (!result.canceled) setImageUri(result.assets[0].uri)
  }

  const handleTakePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync()
    if (!perm.granted) { Alert.alert('Permission needed', 'Allow camera access.'); return }
    const result = await ImagePicker.launchCameraAsync({ allowsEditing: true, quality: 0.8 })
    if (!result.canceled) setImageUri(result.assets[0].uri)
  }

  const showImageOptions = () => Alert.alert('Add Photo', 'Choose source', [
    { text: 'Camera', onPress: handleTakePhoto },
    { text: 'Photo Library', onPress: handlePickImage },
    { text: 'Cancel', style: 'cancel' },
  ])

  const handleSave = async () => {
    if (!form.first_name?.trim() || !form.last_name?.trim()) {
      Alert.alert('Required', 'First and last name are required.')
      return
    }
    if (!form.city) { Alert.alert('Required', 'City is required.'); return }
    if (!form.subcity) { Alert.alert('Required', 'Subcity is required.'); return }
    if (!form.woreda) { Alert.alert('Required', 'Woreda is required.'); return }
    if (!form.ketena) { Alert.alert('Required', 'Ketena is required.'); return }
    if (!form.block) { Alert.alert('Required', 'Block is required.'); return }
    setSaving(true)
    try {
      const base: Record<string, any> = {
        first_name: form.first_name.trim(),
        middle_name: form.middle_name?.trim() ?? '',
        last_name: form.last_name.trim(),
        phone_number: form.phone_number?.trim(),
        reg_payment_method: form.reg_payment_method,
        reg_amount_paid: parseFloat(form.reg_amount_paid) || 0,
        reg_transaction_ref: form.reg_transaction_ref?.trim() ?? '',
      }
      if (form.city) base.city = form.city
      if (form.subcity) base.subcity = form.subcity
      if (form.woreda) base.woreda = form.woreda
      if (form.ketena) base.ketena = form.ketena
      if (form.block) base.block = form.block
      if (form.latitude && form.longitude) {
        base.latitude = form.latitude
        base.longitude = form.longitude
        base.location_source = 'gps'
      }
      if (customerType === 'individual') {
        base.fan_no = form.fan_no?.trim()
        base.family_size = parseInt(form.family_size) || 1
      } else {
        base.tin_no = form.tin_no?.trim()
        base.category = form.category
      }

      // Build FormData if an image is attached, otherwise send JSON
      let payload: FormData | Record<string, any> = base
      if (imageUri) {
        const fd = new FormData()
        for (const [k, v] of Object.entries(base)) {
          if (v !== null && v !== undefined) fd.append(k, String(v))
        }
        fd.append('id_tin_certificate', {
          uri: imageUri,
          type: 'image/jpeg',
          name: customerType === 'individual' ? 'id_front.jpg' : 'trade_license.jpg',
        } as any)
        payload = fd
      }

      if (customerType === 'individual') {
        await updateCustomer(customerId, payload)
      } else {
        await updateOrgCustomer(customerId, payload)
      }
      setShowEdit(false)
      fetchCustomer()
    } catch (e: any) {
      const d = e?.response?.data
      const msg = typeof d === 'string' ? d
        : d?.fan_no?.[0] ?? d?.tin_no?.[0] ?? d?.phone_number?.[0] ?? d?.detail ?? 'Save failed.'
      Alert.alert('Error', msg)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <View style={s.center}><ActivityIndicator color="#1B5C28" size="large" /></View>
  }
  if (!customer) return null

  const fullName = [customer.first_name, customer.middle_name, customer.last_name].filter(Boolean).join(' ')

  return (
    <View style={{ flex: 1, backgroundColor: '#F9FAFB' }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        {/* Hero card */}
        <View style={s.hero}>
          <View style={s.heroAvatar}>
            <Text style={s.heroInitials}>{(customer.first_name ?? '?')[0]?.toUpperCase()}</Text>
          </View>
          <Text style={s.heroName}>{fullName}</Text>
          <Text style={s.heroId}>{customer.customer_id}</Text>
          <View style={s.heroBadge}>
            <Text style={s.heroBadgeText}>{customerType === 'individual' ? 'Individual' : customer.category?.replace('_', ' ') ?? 'Organization'}</Text>
          </View>
        </View>

        {/* Info rows */}
        <View style={s.card}>
          <Text style={s.cardTitle}>Contact</Text>
          <Row label="Phone" value={customer.phone_number} />
          {customerType === 'individual' && <Row label="FAN No." value={customer.fan_no} />}
          {customerType === 'individual' && <Row label="Family Size" value={String(customer.family_size ?? '-')} />}
          {customerType === 'organization' && <Row label="TIN No." value={customer.tin_no} />}
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>Location</Text>
          <Row label="City" value={customer.city_name} />
          <Row label="Subcity" value={customer.subcity_name} />
          <Row label="Woreda" value={customer.woreda_name} />
          <Row label="Ketena" value={customer.ketena_name} />
          <Row label="Block" value={customer.block_name} />
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>Registration</Text>
          <Row label="Payment Method" value={customer.reg_payment_method} />
          <Row label="Amount Paid" value={customer.reg_amount_paid ? `${customer.reg_amount_paid} ETB` : null} />
          <Row label="Transaction Ref" value={customer.reg_transaction_ref} />
          <Row label="GPS" value={customer.latitude && customer.longitude ? `${parseFloat(customer.latitude).toFixed(5)}, ${parseFloat(customer.longitude).toFixed(5)}` : null} />
          <Row label="Certificate" value={customer.id_tin_certificate ? '✓ Uploaded' : '✗ Not uploaded'} />
          <Row label="Registered By" value={customer.created_by_name} />
          <Row label="Registered At" value={customer.created_at ? new Date(customer.created_at).toLocaleDateString() : null} />
        </View>

        {isOwn && (
          <TouchableOpacity style={s.editBtn} onPress={openEdit}>
            <Text style={s.editBtnText}>Edit Customer</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Edit Modal */}
      <Modal visible={showEdit} animationType="slide" onRequestClose={() => setShowEdit(false)}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[s.modalHeader, { paddingTop: insets.top + 12 }]}>
            <TouchableOpacity onPress={() => setShowEdit(false)}>
              <Text style={s.modalCancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={s.modalTitle}>Edit Customer</Text>
            <View style={{ width: 52 }} />
          </View>

          <ScrollView style={s.modalBody} keyboardShouldPersistTaps="handled">
            <SectionTitle>Personal Info</SectionTitle>
            <Field label="First Name *" value={form.first_name ?? ''} onChange={v => setForm(f => ({ ...f, first_name: v }))} />
            <Field label="Middle Name" value={form.middle_name ?? ''} onChange={v => setForm(f => ({ ...f, middle_name: v }))} />
            <Field label="Last Name *" value={form.last_name ?? ''} onChange={v => setForm(f => ({ ...f, last_name: v }))} />
            <Field label="Phone Number *" value={form.phone_number ?? ''} onChange={v => setForm(f => ({ ...f, phone_number: v }))} keyboardType="phone-pad" />

            {customerType === 'individual' ? (
              <>
                <Field label="FAN Number *" value={form.fan_no ?? ''} onChange={v => setForm(f => ({ ...f, fan_no: v }))} />
                <Field label="Family Size" value={form.family_size ?? '1'} onChange={v => setForm(f => ({ ...f, family_size: v }))} keyboardType="numeric" />
              </>
            ) : (
              <>
                <Field label="TIN Number *" value={form.tin_no ?? ''} onChange={v => setForm(f => ({ ...f, tin_no: v }))} />
                <SectionTitle>Category</SectionTitle>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={s.chipRow}>
                    {ORG_CATEGORIES.map(c => (
                      <TouchableOpacity key={c} style={[s.chip, form.category === c && s.chipActive]} onPress={() => setForm(f => ({ ...f, category: c }))}>
                        <Text style={[s.chipText, form.category === c && s.chipTextActive]}>{c.replace('_', ' ')}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>
              </>
            )}

            <SectionTitle>Location (all levels required)</SectionTitle>
            {cities.length === 0
              ? <ActivityIndicator color="#1B5C28" style={{ marginVertical: 8 }} />
              : <LocationPicker label="City *" options={cities} selected={form.city} onSelect={onCityChange} required loading={loadingCascade} />
            }
            {form.city > 0 && <LocationPicker label="Subcity *" options={subcities} selected={form.subcity} onSelect={onSubcityChange} required loading={loadingCascade} />}
            {form.subcity > 0 && <LocationPicker label="Woreda *" options={woredas} selected={form.woreda} onSelect={onWoredaChange} required loading={loadingCascade} />}
            {form.woreda > 0 && <LocationPicker label="Ketena *" options={ketenas} selected={form.ketena} onSelect={onKetenaChange} required loading={loadingCascade} />}
            {form.ketena > 0 && <LocationPicker label="Block *" options={blocks} selected={form.block} onSelect={id => setForm(f => ({ ...f, block: id }))} required loading={loadingCascade} />}

            <SectionTitle>GPS Coordinates</SectionTitle>
            <TouchableOpacity style={s.gpsBtn} onPress={handleGetLocation} disabled={gettingLocation}>
              {gettingLocation
                ? <ActivityIndicator color="#1B5C28" size="small" />
                : <Text style={s.gpsBtnText}>
                    {form.latitude ? `📍 ${parseFloat(form.latitude).toFixed(6)}, ${parseFloat(form.longitude).toFixed(6)}` : '📍 Get GPS Location'}
                  </Text>
              }
            </TouchableOpacity>
            {form.latitude ? (
              <TouchableOpacity onPress={() => setForm(f => ({ ...f, latitude: '', longitude: '', location_source: '' }))}>
                <Text style={s.clearGps}>Clear GPS</Text>
              </TouchableOpacity>
            ) : null}

            <SectionTitle>{customerType === 'individual' ? 'ID Card (Front Photo)' : 'Trade License'}</SectionTitle>
            {imageUri ? (
              <View style={s.imagePreviewWrap}>
                <Image source={{ uri: imageUri }} style={s.imagePreview} resizeMode="cover" />
                <TouchableOpacity style={s.changePhotoBtn} onPress={showImageOptions}>
                  <Text style={s.changePhotoBtnText}>Change Photo</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.removePhotoBtn} onPress={() => setImageUri(null)}>
                  <Text style={s.removePhotoBtnText}>Remove</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                {customer?.id_tin_certificate && (
                  <Text style={s.existingPhotoNote}>✓ Certificate on file — tap to replace</Text>
                )}
                <TouchableOpacity style={s.photoPickBtn} onPress={showImageOptions}>
                  <Text style={s.photoPickBtnText}>
                    📷 {customerType === 'individual' ? 'Change ID Card Photo' : 'Change Trade License Photo'}
                  </Text>
                </TouchableOpacity>
              </>
            )}

            <SectionTitle>Registration Payment</SectionTitle>
            <Text style={s.label}>Payment Method</Text>
            <View style={s.chipRow}>
              {PAYMENT_METHODS.map(m => (
                <TouchableOpacity key={m} style={[s.chip, form.reg_payment_method === m && s.chipActive]} onPress={() => setForm(f => ({ ...f, reg_payment_method: m }))}>
                  <Text style={[s.chipText, form.reg_payment_method === m && s.chipTextActive]}>{m.toUpperCase()}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Field label="Amount Paid (ETB)" value={form.reg_amount_paid ?? ''} onChange={v => setForm(f => ({ ...f, reg_amount_paid: v }))} keyboardType="numeric" />
            {form.reg_payment_method !== 'cash' && (
              <Field label="Transaction Ref" value={form.reg_transaction_ref ?? ''} onChange={v => setForm(f => ({ ...f, reg_transaction_ref: v }))} />
            )}
            <TouchableOpacity
              style={[s.saveBtn, saving && { opacity: 0.5 }]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving
                ? <ActivityIndicator color="#fff" />
                : <Text style={s.saveBtnText}>Save Changes</Text>
              }
            </TouchableOpacity>
            <View style={{ height: insets.bottom + 16 }} />
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  )
}

// ── Sub-components ────────────────────────────────────────────────────────────

function Row({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null
  return (
    <View style={s.row}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={s.rowValue}>{value}</Text>
    </View>
  )
}

function SectionTitle({ children }: { children: string }) {
  return <Text style={s.sectionTitle}>{children}</Text>
}

function Field({ label, value, onChange, keyboardType = 'default' }: {
  label: string; value: string; onChange: (v: string) => void; keyboardType?: any
}) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput style={s.input} value={value} onChangeText={onChange} keyboardType={keyboardType} autoCapitalize="sentences" />
    </View>
  )
}

function LocationPicker({ label, options, selected, onSelect, required, loading }: {
  label: string; options: { id: number; name: string }[]; selected: number; onSelect: (id: number) => void; required?: boolean; loading?: boolean
}) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={[s.label, required && !selected && { color: '#EF4444' }]}>{label}</Text>
      {loading && options.length === 0
        ? <ActivityIndicator color="#1B5C28" size="small" style={{ alignSelf: 'flex-start', marginVertical: 4 }} />
        : options.length === 0
          ? <Text style={{ fontSize: 12, color: '#9CA3AF', paddingVertical: 4 }}>Loading…</Text>
          : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={s.chipRow}>
                {options.map(o => (
                  <TouchableOpacity key={o.id} style={[s.chip, selected === o.id && s.chipActive]} onPress={() => onSelect(o.id)}>
                    <Text style={[s.chipText, selected === o.id && s.chipTextActive]}>{o.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          )
      }
    </View>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  hero: { backgroundColor: '#1B5C28', paddingTop: 24, paddingBottom: 32, alignItems: 'center' },
  heroAvatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  heroInitials: { fontSize: 30, fontWeight: '800', color: '#1B5C28' },
  heroName: { color: '#fff', fontSize: 18, fontWeight: '700' },
  heroId: { color: '#a5d6a7', fontSize: 12, marginTop: 4 },
  heroBadge: { marginTop: 8, backgroundColor: '#ffffff30', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
  heroBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700', letterSpacing: 0.5, textTransform: 'capitalize' },
  card: { margin: 12, marginBottom: 0, backgroundColor: '#fff', borderRadius: 12, padding: 16, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 },
  cardTitle: { fontSize: 13, fontWeight: '700', color: '#1B5C28', marginBottom: 12, textTransform: 'uppercase', letterSpacing: 0.5 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#F9FAFB' },
  rowLabel: { fontSize: 13, color: '#6B7280', flex: 1 },
  rowValue: { fontSize: 13, color: '#111827', fontWeight: '500', flex: 2, textAlign: 'right' },
  editBtn: { margin: 16, marginTop: 20, backgroundColor: '#1B5C28', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  editBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  // Modal
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#F3F4F6', backgroundColor: '#fff' },
  saveBtn: { backgroundColor: '#1B5C28', borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 24, marginHorizontal: 0 },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  modalTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  modalCancel: { color: '#6B7280', fontSize: 15 },
  modalSave: { color: '#1B5C28', fontSize: 15, fontWeight: '700' },
  modalBody: { flex: 1, padding: 16, backgroundColor: '#F9FAFB' },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: '#1B5C28', marginTop: 16, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  label: { fontSize: 13, color: '#374151', fontWeight: '500', marginBottom: 4 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#111827' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: '#D1D5DB', backgroundColor: '#fff' },
  chipActive: { backgroundColor: '#1B5C28', borderColor: '#1B5C28' },
  chipText: { fontSize: 12, color: '#374151', fontWeight: '500' },
  chipTextActive: { color: '#fff' },
  gpsBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#1B5C28', borderRadius: 8, paddingVertical: 10, backgroundColor: '#e8f5e9', marginBottom: 6 },
  gpsBtnText: { color: '#1B5C28', fontWeight: '600', fontSize: 13 },
  clearGps: { color: '#EF4444', fontSize: 12, textAlign: 'center', marginBottom: 8 },
  photoPickBtn: { borderWidth: 1, borderColor: '#D1D5DB', borderStyle: 'dashed', borderRadius: 8, paddingVertical: 20, alignItems: 'center', backgroundColor: '#F9FAFB', marginBottom: 8 },
  photoPickBtnText: { color: '#6B7280', fontWeight: '600', fontSize: 14 },
  imagePreviewWrap: { marginBottom: 8 },
  imagePreview: { width: '100%', height: 180, borderRadius: 8, marginBottom: 8 },
  changePhotoBtn: { borderWidth: 1, borderColor: '#1B5C28', borderRadius: 8, paddingVertical: 8, alignItems: 'center', marginBottom: 6 },
  changePhotoBtnText: { color: '#1B5C28', fontWeight: '600', fontSize: 13 },
  removePhotoBtn: { borderWidth: 1, borderColor: '#EF4444', borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
  removePhotoBtnText: { color: '#EF4444', fontWeight: '600', fontSize: 13 },
  existingPhotoNote: { fontSize: 12, color: '#10B981', marginBottom: 6 },
})
