import React, { useState, useCallback, useRef } from 'react'
import {
  View, Text, TextInput, FlatList, TouchableOpacity,
  StyleSheet, Alert, Modal, ScrollView, ActivityIndicator,
  KeyboardAvoidingView, Platform, Image,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import * as ImagePicker from 'expo-image-picker'
import * as Location from 'expo-location'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import type { CustomersStackParams } from '../../navigation/types'
import { useAuth } from '../../context/AuthContext'
import {
  getMyCustomers, searchCustomers, createCustomer, updateCustomer,
  getMyOrgCustomers, searchOrgCustomers, createOrgCustomer, updateOrgCustomer,
  getCities, getSubcities, getWoredas, getKetenas, getBlocksByKetena,
} from '../../api/customers'

type Props = NativeStackScreenProps<CustomersStackParams, 'CustomersList'>
type Tab = 'individual' | 'organization'
type Customer = Record<string, any>
type LocationOption = { id: number; name: string }

const PAYMENT_METHODS = ['cash', 'cbe', 'telebirr', 'chapa']
const ORG_CATEGORIES = ['hotel', 'kiosk_shop', 'cafe', 'restaurant']

const emptyForm = {
  first_name: '', middle_name: '', last_name: '', phone_number: '',
  fan_no: '', family_size: '1',
  tin_no: '', category: 'hotel',
  city: 0, subcity: 0, woreda: 0, ketena: 0, block: 0,
  reg_payment_method: 'cash', reg_amount_paid: '', reg_transaction_ref: '',
  latitude: '', longitude: '', location_source: '',
}

export default function CustomersScreen({ navigation }: Props) {
  const { userId } = useAuth()
  const insets = useSafeAreaInsets()

  const [tab, setTab] = useState<Tab>('individual')
  const [search, setSearch] = useState('')
  const [isSearchMode, setIsSearchMode] = useState(false)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [allMine, setAllMine] = useState<{ individual: Customer[]; organization: Customer[] }>({ individual: [], organization: [] })
  const [loading, setLoading] = useState(false)
  const [modalVisible, setModalVisible] = useState(false)
  const [editing, setEditing] = useState<Customer | null>(null)
  const [form, setForm] = useState({ ...emptyForm })
  const [imageUri, setImageUri] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [gettingLocation, setGettingLocation] = useState(false)

  // Location cascade state
  const [cities, setCities] = useState<LocationOption[]>([])
  const [subcities, setSubcities] = useState<LocationOption[]>([])
  const [woredas, setWoredas] = useState<LocationOption[]>([])
  const [ketenas, setKetenas] = useState<LocationOption[]>([])
  const [blocks, setBlocks] = useState<LocationOption[]>([])
  const [loadingCities, setLoadingCities] = useState(false)
  const [loadingCascade, setLoadingCascade] = useState(false)

  // ── Fetch data ──────────────────────────────────────────────────────────────
  const fetchMine = useCallback(async (activeTab: Tab = tab) => {
    setLoading(true); setIsSearchMode(false)
    try {
      const res = activeTab === 'individual' ? await getMyCustomers() : await getMyOrgCustomers()
      const list = res.data.results ?? res.data
      setCustomers(list)
      setAllMine(prev => ({ ...prev, [activeTab]: list }))
    } catch { Alert.alert('Error', 'Failed to load customers.') }
    finally { setLoading(false) }
  }, [tab])

  React.useEffect(() => {
    // Load both tab counts for stats on mount
    getMyCustomers().then(r => setAllMine(prev => ({ ...prev, individual: r.data.results ?? r.data }))).catch(() => {})
    getMyOrgCustomers().then(r => setAllMine(prev => ({ ...prev, organization: r.data.results ?? r.data }))).catch(() => {})
  }, [])

  React.useEffect(() => { fetchMine(tab) }, [tab])

  const handleSearch = async () => {
    if (!search.trim()) { fetchMine(); return }
    setLoading(true); setIsSearchMode(true)
    try {
      const res = tab === 'individual'
        ? await searchCustomers(search.trim())
        : await searchOrgCustomers(search.trim())
      setCustomers(res.data.results ?? res.data)
    } catch { Alert.alert('Error', 'Search failed.') }
    finally { setLoading(false) }
  }

  const switchTab = (t: Tab) => { setTab(t); setSearch(''); setIsSearchMode(false); setCustomers([]) }

  // ── Open form ───────────────────────────────────────────────────────────────
  const openForm = async (c: Customer | null) => {
    setEditing(c)
    setImageUri(null)
    setSubcities([]); setWoredas([]); setKetenas([]); setBlocks([])

    if (c) {
      setForm({
        first_name: c.first_name ?? '', middle_name: c.middle_name ?? '',
        last_name: c.last_name ?? '', phone_number: c.phone_number ?? '',
        fan_no: c.fan_no ?? '', family_size: String(c.family_size ?? '1'),
        tin_no: c.tin_no ?? '', category: c.category ?? 'hotel',
        city: c.city ?? 0, subcity: c.subcity ?? 0, woreda: c.woreda ?? 0,
        ketena: c.ketena ?? 0, block: c.block ?? 0,
        reg_payment_method: c.reg_payment_method ?? 'cash',
        reg_amount_paid: String(c.reg_amount_paid ?? ''),
        reg_transaction_ref: c.reg_transaction_ref ?? '',
        latitude: String(c.latitude ?? ''), longitude: String(c.longitude ?? ''),
        location_source: c.location_source ?? '',
      })
    } else {
      setForm({ ...emptyForm })
    }

    setModalVisible(true)

    // Load cities
    setLoadingCities(true)
    try { const r = await getCities(); setCities(r.data.results ?? r.data) }
    catch { Alert.alert('Error', 'Could not load cities.') }
    finally { setLoadingCities(false) }

    // For edit: silently load the full cascade so existing selections are shown
    if (c?.city) {
      setLoadingCascade(true)
      try {
        const [sc, wr, kt, bl] = await Promise.all([
          c.city ? getSubcities(c.city).then(r => r.data.results ?? r.data) : Promise.resolve([]),
          c.subcity ? getWoredas(c.subcity).then(r => r.data.results ?? r.data) : Promise.resolve([]),
          c.woreda ? getKetenas(c.woreda).then(r => r.data.results ?? r.data) : Promise.resolve([]),
          c.ketena ? getBlocksByKetena(c.ketena).then(r => r.data.results ?? r.data) : Promise.resolve([]),
        ])
        setSubcities(sc); setWoredas(wr); setKetenas(kt); setBlocks(bl)
      } catch { /* cascade load failure is non-blocking */ }
      finally { setLoadingCascade(false) }
    }
  }

  // ── Location cascade handlers ────────────────────────────────────────────────
  const onCityChange = async (id: number) => {
    setForm(f => ({ ...f, city: id, subcity: 0, woreda: 0, ketena: 0, block: 0 }))
    setSubcities([]); setWoredas([]); setKetenas([]); setBlocks([])
    if (id) try { const r = await getSubcities(id); setSubcities(r.data.results ?? r.data) } catch { }
  }
  const onSubcityChange = async (id: number) => {
    setForm(f => ({ ...f, subcity: id, woreda: 0, ketena: 0, block: 0 }))
    setWoredas([]); setKetenas([]); setBlocks([])
    if (id) try { const r = await getWoredas(id); setWoredas(r.data.results ?? r.data) } catch { }
  }
  const onWoredaChange = async (id: number) => {
    setForm(f => ({ ...f, woreda: id, ketena: 0, block: 0 }))
    setKetenas([]); setBlocks([])
    if (id) try { const r = await getKetenas(id); setKetenas(r.data.results ?? r.data) } catch { }
  }
  const onKetenaChange = async (id: number) => {
    setForm(f => ({ ...f, ketena: id, block: 0 }))
    setBlocks([])
    if (id) try { const r = await getBlocksByKetena(id); setBlocks(r.data.results ?? r.data) } catch { }
  }

  // ── GPS ─────────────────────────────────────────────────────────────────────
  const handleGetLocation = async () => {
    setGettingLocation(true)
    try {
      const { status } = await Location.requestForegroundPermissionsAsync()
      if (status !== 'granted') { Alert.alert('Permission denied', 'Allow location access for GPS.'); return }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
      setForm(f => ({
        ...f,
        latitude: String(loc.coords.latitude),
        longitude: String(loc.coords.longitude),
        location_source: 'gps',
      }))
    } catch { Alert.alert('Error', 'Could not get GPS location.') }
    finally { setGettingLocation(false) }
  }

  // ── Image ────────────────────────────────────────────────────────────────────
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

  // ── Save ─────────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!form.first_name.trim() || !form.last_name.trim()) {
      Alert.alert('Required', 'First name and last name are required.'); return
    }
    if (!form.phone_number.trim()) {
      Alert.alert('Required', 'Phone number is required.'); return
    }
    if (tab === 'individual' && !form.fan_no.trim()) {
      Alert.alert('Required', 'FAN number is required.'); return
    }
    if (tab === 'organization' && !form.tin_no.trim()) {
      Alert.alert('Required', 'TIN number is required.'); return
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
        middle_name: form.middle_name.trim(),
        last_name: form.last_name.trim(),
        phone_number: form.phone_number.trim(),
        city: form.city,
        subcity: form.subcity,
        woreda: form.woreda,
        ketena: form.ketena,
        block: form.block,
        reg_payment_method: form.reg_payment_method,
        reg_amount_paid: parseFloat(form.reg_amount_paid) || 0,
        reg_transaction_ref: form.reg_transaction_ref.trim(),
      }
      if (form.latitude && form.longitude) {
        base.latitude = form.latitude
        base.longitude = form.longitude
        base.location_source = 'gps'
      }
      if (tab === 'individual') {
        base.fan_no = form.fan_no.trim()
        base.family_size = parseInt(form.family_size) || 1
      } else {
        base.tin_no = form.tin_no.trim()
        base.category = form.category
      }

      // Use FormData only when an image is selected
      let payload: FormData | Record<string, any> = base
      if (imageUri) {
        const fd = new FormData()
        for (const [k, v] of Object.entries(base)) {
          if (v !== null && v !== undefined) fd.append(k, String(v))
        }
        fd.append('id_tin_certificate', { uri: imageUri, type: 'image/jpeg', name: tab === 'individual' ? 'id_front.jpg' : 'trade_license.jpg' } as any)
        payload = fd
      }

      if (tab === 'individual') {
        editing ? await updateCustomer(editing.id, payload) : await createCustomer(payload)
      } else {
        editing ? await updateOrgCustomer(editing.id, payload) : await createOrgCustomer(payload)
      }

      setModalVisible(false)
      fetchMine()
      // Refresh both counts for stats
      getMyCustomers().then(r => setAllMine(prev => ({ ...prev, individual: r.data.results ?? r.data }))).catch(() => {})
      getMyOrgCustomers().then(r => setAllMine(prev => ({ ...prev, organization: r.data.results ?? r.data }))).catch(() => {})
    } catch (e: any) {
      const d = e?.response?.data
      const msg = typeof d === 'string' ? d
        : d?.fan_no?.[0] ?? d?.tin_no?.[0] ?? d?.phone_number?.[0] ?? d?.non_field_errors?.[0] ?? d?.detail ?? 'Save failed. Please check all fields.'
      Alert.alert('Error', msg)
    } finally {
      setSaving(false)
    }
  }

  // ── Stats ─────────────────────────────────────────────────────────────────────
  const todayStr = new Date().toISOString().slice(0, 10)
  const allList = [...allMine.individual, ...allMine.organization]
  const totalRegistered = allList.length
  const todayRegistered = allList.filter(c => (c.created_at ?? '').startsWith(todayStr)).length

  // ── Render card ───────────────────────────────────────────────────────────────
  const renderCustomer = ({ item: c }: { item: Customer }) => {
    const isOwn = c.created_by === userId
    return (
      <TouchableOpacity
        style={s.card}
        onPress={() => navigation.navigate('CustomerDetail', { customerId: c.id, customerType: tab, isOwn })}
        activeOpacity={0.7}
      >
        <View style={s.cardTop}>
          <View style={s.cardAvatar}>
            <Text style={s.cardAvatarText}>{(c.first_name ?? '?')[0]?.toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.name}>{c.first_name} {c.middle_name ? `${c.middle_name} ` : ''}{c.last_name}</Text>
            <Text style={s.sub}>
              {c.phone_number}{tab === 'individual' ? ` · FAN: ${c.fan_no}` : ` · TIN: ${c.tin_no}`}
            </Text>
            {(c.ketena_name || c.block_name) && (
              <Text style={s.sub}>{[c.ketena_name, c.block_name].filter(Boolean).join(' · ')}</Text>
            )}
            <Text style={[s.regBy, !isOwn && s.regByOther]}>
              {isOwn ? '✓ You registered this' : `Registered by ${c.created_by_name ?? 'someone else'}`}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 6 }}>
            <Text style={s.cid}>{c.customer_id}</Text>
            {isOwn && (
              <TouchableOpacity style={s.editChip} onPress={() => openForm(c)}>
                <Text style={s.editChipText}>Edit</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </TouchableOpacity>
    )
  }

  // ── Bottom safe area padding for list ─────────────────────────────────────────
  const listBottomPad = insets.bottom + 70 // tab bar ~60 + buffer

  return (
    <View style={s.container}>
      {/* Header */}
      <View style={[s.header, { paddingTop: insets.top + 12 }]}>
        <Text style={s.title}>Customers</Text>
        <TouchableOpacity style={s.addBtn} onPress={() => openForm(null)}>
          <Text style={s.addBtnText}>+ Register</Text>
        </TouchableOpacity>
      </View>

      {/* Stats bar */}
      <View style={s.statsBar}>
        <View style={s.statItem}>
          <Text style={s.statValue}>{todayRegistered}</Text>
          <Text style={s.statLabel}>Today</Text>
        </View>
        <View style={s.statDivider} />
        <View style={s.statItem}>
          <Text style={s.statValue}>{totalRegistered}</Text>
          <Text style={s.statLabel}>Total by you</Text>
        </View>
      </View>

      {/* Tabs */}
      <View style={s.tabRow}>
        {(['individual', 'organization'] as Tab[]).map(t => (
          <TouchableOpacity key={t} style={[s.tabBtn, tab === t && s.tabBtnActive]} onPress={() => switchTab(t)}>
            <Text style={[s.tabBtnText, tab === t && s.tabBtnTextActive]}>
              {t === 'individual' ? 'Individual' : 'Organization'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Search */}
      <View style={s.searchRow}>
        <TextInput
          style={s.searchInput}
          placeholder={tab === 'individual' ? 'Search by name, phone, FAN…' : 'Search by name, phone, TIN…'}
          value={search} onChangeText={setSearch}
          onSubmitEditing={handleSearch} returnKeyType="search"
        />
        {search
          ? <TouchableOpacity style={s.searchBtn} onPress={() => { setSearch(''); fetchMine() }}><Text style={s.searchBtnText}>✕</Text></TouchableOpacity>
          : <TouchableOpacity style={s.searchBtn} onPress={handleSearch}><Text style={s.searchBtnText}>🔍</Text></TouchableOpacity>
        }
      </View>
      {isSearchMode && <Text style={s.searchNote}>Search results — tap ✕ to return to your customers</Text>}

      {loading
        ? <ActivityIndicator style={{ marginTop: 40 }} color="#1B5C28" />
        : (
          <FlatList
            data={customers}
            keyExtractor={c => String(c.id)}
            renderItem={renderCustomer}
            contentContainerStyle={{ paddingBottom: listBottomPad }}
            ListEmptyComponent={
              <Text style={s.empty}>
                {isSearchMode ? 'No customers found.' : `No ${tab} customers registered yet.`}
              </Text>
            }
          />
        )
      }

      {/* ── Register / Edit Modal ── */}
      <Modal visible={modalVisible} animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {/* Modal top bar — only Cancel, no Save here */}
          <View style={[s.modalHeader, { paddingTop: insets.top + 12 }]}>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Text style={s.modalCancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={s.modalTitle}>
              {editing ? 'Edit' : 'Register'} {tab === 'individual' ? 'Individual' : 'Organization'}
            </Text>
            <View style={{ width: 52 }} />{/* spacer to center title */}
          </View>

          <ScrollView
            style={s.modalBody}
            contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
            keyboardShouldPersistTaps="handled"
          >
            {/* ── Personal Info ── */}
            <SectionTitle>Personal Info</SectionTitle>
            <Field label="First Name *" value={form.first_name} onChange={v => setForm(f => ({ ...f, first_name: v }))} />
            <Field label="Middle Name" value={form.middle_name} onChange={v => setForm(f => ({ ...f, middle_name: v }))} />
            <Field label="Last Name *" value={form.last_name} onChange={v => setForm(f => ({ ...f, last_name: v }))} />
            <Field label="Phone Number *" value={form.phone_number} onChange={v => setForm(f => ({ ...f, phone_number: v }))} keyboardType="phone-pad" />

            {tab === 'individual' ? (
              <>
                <Field label="FAN Number *" value={form.fan_no} onChange={v => setForm(f => ({ ...f, fan_no: v }))} />
                <Field label="Family Size" value={form.family_size} onChange={v => setForm(f => ({ ...f, family_size: v }))} keyboardType="numeric" />
              </>
            ) : (
              <>
                <Field label="TIN Number *" value={form.tin_no} onChange={v => setForm(f => ({ ...f, tin_no: v }))} />
                <SectionTitle>Category *</SectionTitle>
                <View style={s.chipRow}>
                  {ORG_CATEGORIES.map(c => (
                    <TouchableOpacity key={c} style={[s.chip, form.category === c && s.chipActive]} onPress={() => setForm(f => ({ ...f, category: c }))}>
                      <Text style={[s.chipText, form.category === c && s.chipTextActive]}>{c.replace('_', ' ')}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}

            {/* ── Location (all required) ── */}
            <SectionTitle>Location (all levels required)</SectionTitle>
            {editing && (editing.ketena_name || editing.block_name) && (
              <Text style={s.currentLocation}>
                Current: {[editing.woreda_name, editing.ketena_name, editing.block_name].filter(Boolean).join(' › ')}
                {loadingCascade ? '  (loading options…)' : '  — select below to change'}
              </Text>
            )}
            {loadingCities
              ? <ActivityIndicator color="#1B5C28" style={{ marginVertical: 8 }} />
              : <LocationPicker label="City *" options={cities} selected={form.city} onSelect={onCityChange} required />
            }
            {form.city > 0 && (
              <LocationPicker label="Subcity *" options={subcities} selected={form.subcity} onSelect={onSubcityChange} required loading={loadingCascade && subcities.length === 0} />
            )}
            {form.subcity > 0 && (
              <LocationPicker label="Woreda *" options={woredas} selected={form.woreda} onSelect={onWoredaChange} required loading={loadingCascade && woredas.length === 0} />
            )}
            {form.woreda > 0 && (
              <LocationPicker label="Ketena *" options={ketenas} selected={form.ketena} onSelect={onKetenaChange} required loading={loadingCascade && ketenas.length === 0} />
            )}
            {form.ketena > 0 && (
              <LocationPicker label="Block *" options={blocks} selected={form.block} onSelect={id => setForm(f => ({ ...f, block: id }))} required loading={loadingCascade && blocks.length === 0} />
            )}

            {/* ── GPS ── */}
            <SectionTitle>GPS Coordinates</SectionTitle>
            <TouchableOpacity style={s.gpsBtn} onPress={handleGetLocation} disabled={gettingLocation}>
              {gettingLocation
                ? <ActivityIndicator color="#1B5C28" size="small" />
                : <Text style={s.gpsBtnText}>
                    {form.latitude
                      ? `📍 ${parseFloat(form.latitude).toFixed(6)}, ${parseFloat(form.longitude).toFixed(6)}`
                      : '📍 Get GPS Location'}
                  </Text>
              }
            </TouchableOpacity>
            {!!form.latitude && (
              <TouchableOpacity onPress={() => setForm(f => ({ ...f, latitude: '', longitude: '', location_source: '' }))}>
                <Text style={s.clearGps}>Clear GPS</Text>
              </TouchableOpacity>
            )}

            {/* ── Certificate / ID ── */}
            <SectionTitle>{tab === 'individual' ? 'ID Card — Front Photo' : 'Trade License'}</SectionTitle>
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
                {editing?.id_tin_certificate && (
                  <Text style={s.existingPhotoNote}>✓ Certificate on file — tap below to replace</Text>
                )}
                <TouchableOpacity style={s.photoPickBtn} onPress={showImageOptions}>
                  <Text style={s.photoPickBtnText}>
                    📷 {tab === 'individual' ? 'Add ID Card Photo' : 'Add Trade License Photo'}
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {/* ── Registration Payment ── */}
            <SectionTitle>Registration Payment</SectionTitle>
            <Text style={s.label}>Payment Method</Text>
            <View style={s.chipRow}>
              {PAYMENT_METHODS.map(m => (
                <TouchableOpacity key={m} style={[s.chip, form.reg_payment_method === m && s.chipActive]} onPress={() => setForm(f => ({ ...f, reg_payment_method: m }))}>
                  <Text style={[s.chipText, form.reg_payment_method === m && s.chipTextActive]}>{m.toUpperCase()}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Field label="Amount Paid (ETB)" value={form.reg_amount_paid} onChange={v => setForm(f => ({ ...f, reg_amount_paid: v }))} keyboardType="numeric" />
            {form.reg_payment_method !== 'cash' && (
              <Field label="Transaction Ref" value={form.reg_transaction_ref} onChange={v => setForm(f => ({ ...f, reg_transaction_ref: v }))} />
            )}

            {/* ── Save button at the bottom ── */}
            <TouchableOpacity
              style={[s.saveBtn, saving && { opacity: 0.5 }]}
              onPress={handleSave}
              disabled={saving}
              activeOpacity={0.8}
            >
              {saving
                ? <ActivityIndicator color="#fff" />
                : <Text style={s.saveBtnText}>{editing ? 'Save Changes' : 'Register Customer'}</Text>
              }
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  )
}

// ── Sub-components ────────────────────────────────────────────────────────────

function SectionTitle({ children }: { children: string }) {
  return <Text style={s.section}>{children}</Text>
}

function Field({ label, value, onChange, keyboardType = 'default' }: {
  label: string; value: string; onChange: (v: string) => void; keyboardType?: any
}) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        style={s.input} value={value} onChangeText={onChange}
        keyboardType={keyboardType} autoCapitalize="sentences"
      />
    </View>
  )
}

function LocationPicker({ label, options, selected, onSelect, required, loading }: {
  label: string; options: LocationOption[]; selected: number
  onSelect: (id: number) => void; required?: boolean; loading?: boolean
}) {
  const labelStyle = required && !selected ? { color: '#EF4444' } : null
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={[s.label, labelStyle]}>{label}</Text>
      {loading ? (
        <ActivityIndicator color="#1B5C28" size="small" style={{ alignSelf: 'flex-start', marginVertical: 4 }} />
      ) : options.length === 0 ? (
        <Text style={s.locationEmpty}>Select the level above first</Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={s.chipRow}>
            {options.map(o => (
              <TouchableOpacity
                key={o.id}
                style={[s.chip, selected === o.id && s.chipActive]}
                onPress={() => onSelect(o.id)}
              >
                <Text style={[s.chipText, selected === o.id && s.chipTextActive]}>{o.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  title: { fontSize: 20, fontWeight: '700', color: '#111827' },
  addBtn: { backgroundColor: '#1B5C28', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8 },
  addBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  statsBar: { flexDirection: 'row', backgroundColor: '#1B5C28', paddingVertical: 12 },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 22, fontWeight: '800', color: '#fff' },
  statLabel: { fontSize: 11, color: '#a5d6a7', marginTop: 2, fontWeight: '500' },
  statDivider: { width: 1, backgroundColor: '#2d7a3a', marginVertical: 4 },
  tabRow: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  tabBtn: { flex: 1, paddingVertical: 11, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabBtnActive: { borderBottomColor: '#1B5C28' },
  tabBtnText: { fontSize: 13, fontWeight: '600', color: '#9CA3AF' },
  tabBtnTextActive: { color: '#1B5C28' },
  searchRow: { flexDirection: 'row', margin: 12, gap: 8 },
  searchInput: { flex: 1, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14 },
  searchBtn: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 8, width: 42, alignItems: 'center', justifyContent: 'center' },
  searchBtnText: { fontSize: 16 },
  searchNote: { fontSize: 12, color: '#6B7280', paddingHorizontal: 16, marginBottom: 4 },
  card: { backgroundColor: '#fff', marginHorizontal: 12, marginTop: 8, borderRadius: 10, padding: 14, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  cardAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#e8f5e9', alignItems: 'center', justifyContent: 'center' },
  cardAvatarText: { fontSize: 16, fontWeight: '700', color: '#1B5C28' },
  name: { fontSize: 14, fontWeight: '600', color: '#111827' },
  sub: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  regBy: { fontSize: 11, color: '#10B981', marginTop: 4, fontWeight: '500' },
  regByOther: { color: '#9CA3AF' },
  cid: { fontSize: 10, color: '#C4B5FD', fontWeight: '600' },
  editChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: '#1B5C28' },
  editChipText: { color: '#1B5C28', fontSize: 11, fontWeight: '600' },
  empty: { textAlign: 'center', color: '#9CA3AF', marginTop: 60, fontSize: 14 },
  // Modal
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#F3F4F6', backgroundColor: '#fff' },
  modalTitle: { fontSize: 15, fontWeight: '700', color: '#111827', flex: 1, textAlign: 'center' },
  modalCancel: { color: '#6B7280', fontSize: 15, width: 52 },
  modalBody: { flex: 1, backgroundColor: '#F9FAFB' },
  section: { fontSize: 12, fontWeight: '700', color: '#1B5C28', marginTop: 20, marginBottom: 8, marginHorizontal: 16, textTransform: 'uppercase', letterSpacing: 0.5 },
  label: { fontSize: 13, color: '#374151', fontWeight: '500', marginBottom: 4, paddingHorizontal: 16 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#111827', marginHorizontal: 16 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, marginBottom: 4 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: '#D1D5DB', backgroundColor: '#fff' },
  chipActive: { backgroundColor: '#1B5C28', borderColor: '#1B5C28' },
  chipText: { fontSize: 12, color: '#374151', fontWeight: '500' },
  chipTextActive: { color: '#fff' },
  locationEmpty: { fontSize: 12, color: '#9CA3AF', paddingHorizontal: 16, paddingVertical: 4, fontStyle: 'italic' },
  currentLocation: { fontSize: 12, color: '#6B7280', backgroundColor: '#F3F4F6', borderRadius: 6, padding: 10, marginHorizontal: 16, marginBottom: 10, lineHeight: 18 },
  // GPS
  gpsBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#1B5C28', borderRadius: 8, paddingVertical: 11, marginHorizontal: 16, backgroundColor: '#e8f5e9', marginBottom: 6 },
  gpsBtnText: { color: '#1B5C28', fontWeight: '600', fontSize: 13 },
  clearGps: { color: '#EF4444', fontSize: 12, textAlign: 'center', marginBottom: 8 },
  // Image
  photoPickBtn: { borderWidth: 1, borderColor: '#D1D5DB', borderStyle: 'dashed', borderRadius: 8, paddingVertical: 20, alignItems: 'center', backgroundColor: '#F9FAFB', marginHorizontal: 16, marginBottom: 8 },
  photoPickBtnText: { color: '#6B7280', fontWeight: '600', fontSize: 14 },
  imagePreviewWrap: { marginHorizontal: 16, marginBottom: 8 },
  imagePreview: { width: '100%', height: 180, borderRadius: 8, marginBottom: 8 },
  changePhotoBtn: { borderWidth: 1, borderColor: '#1B5C28', borderRadius: 8, paddingVertical: 8, alignItems: 'center', marginBottom: 6 },
  changePhotoBtnText: { color: '#1B5C28', fontWeight: '600', fontSize: 13 },
  removePhotoBtn: { borderWidth: 1, borderColor: '#EF4444', borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
  removePhotoBtnText: { color: '#EF4444', fontWeight: '600', fontSize: 13 },
  existingPhotoNote: { fontSize: 12, color: '#10B981', marginBottom: 6, paddingHorizontal: 16 },
  // Save button
  saveBtn: { backgroundColor: '#1B5C28', borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginHorizontal: 16, marginTop: 24 },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
})
