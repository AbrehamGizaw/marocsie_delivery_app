import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  View, Text, FlatList, SectionList, TouchableOpacity, StyleSheet,
  RefreshControl, Alert, ActivityIndicator, TextInput, Modal,
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import type { DeliveryStackParams } from '../../navigation/types'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  getMyBatches, getBatchCustomers,
  verifyDispatch, completeDeliveryBatch, notifyDelay,
} from '../../api/delivery'
import { useAuth } from '../../context/AuthContext'

type Nav = NativeStackNavigationProp<DeliveryStackParams>

const STATUS_COLOR: Record<string, { bg: string; text: string; dot: string }> = {
  pending:     { bg: '#FEF3C7', text: '#92400E', dot: '#F59E0B' },
  in_progress: { bg: '#DBEAFE', text: '#1E40AF', dot: '#3B82F6' },
  completed:   { bg: '#D1FAE5', text: '#065F46', dot: '#10B981' },
  cancelled:   { bg: '#FEE2E2', text: '#991B1B', dot: '#EF4444' },
}

const todayStr = () => new Date().toISOString().split('T')[0]

// ─── Customer row in search results ──────────────────────────────────────────
function SearchCustomerRow({ item, batch, onGo }: {
  item: any
  batch: any
  onGo: () => void
}) {
  const isDelivered = item.status === 'delivered'
  const amount = parseFloat(item.price_per_unit || 0) * parseFloat(item.quantity || 0)
  return (
    <View style={[r.row, isDelivered && r.rowDone]}>
      <View style={{ flex: 1 }}>
        <View style={r.nameRow}>
          <Text style={r.name}>{item.customer_name}</Text>
          {isDelivered
            ? <View style={r.doneTag}><Text style={r.doneTagText}>✓ Done</Text></View>
            : <View style={r.pendingTag}><Text style={r.pendingTagText}>Pending</Text></View>}
        </View>
        {item.customer_phone ? <Text style={r.phone}>📞 {item.customer_phone}</Text> : null}
        {item.customer_id_no ? <Text style={r.idNo}>ID: {item.customer_id_no}</Text> : null}
        <Text style={r.product}>
          📦 {item.product_name}
          {'  ·  '}
          {parseFloat(item.quantity ?? 0).toLocaleString()} {item.product_unit ?? 'units'}
          {amount > 0 ? `  ·  ${amount.toLocaleString()} ETB` : ''}
        </Text>
      </View>
      {!isDelivered && (
        <TouchableOpacity style={r.goBtn} onPress={onGo}>
          <Text style={r.goBtnText}>Go →</Text>
        </TouchableOpacity>
      )}
    </View>
  )
}

// ─── Section header in search results ────────────────────────────────────────
function SearchSectionHeader({ title, batchId, woreda, date, nav }: {
  title: string; batchId: number; woreda: string; date: string; nav: Nav
}) {
  return (
    <TouchableOpacity
      style={r.sectionHeader}
      onPress={() => nav.navigate('BatchDetail', { batchId, woreda, date })}
    >
      <Text style={r.sectionTitle}>{title}</Text>
      <Text style={r.sectionLink}>Open batch →</Text>
    </TouchableOpacity>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main screen
// ─────────────────────────────────────────────────────────────────────────────
export default function DeliveryHomeScreen() {
  const nav = useNavigation<Nav>()
  const { fullName } = useAuth()
  const insets = useSafeAreaInsets()

  const [batches, setBatches] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  // Cross-batch customer index: flat array of {customer, batch}
  const [flatCustomers, setFlatCustomers] = useState<Array<{ customer: any; batch: any }>>([])
  const [customersLoading, setCustomersLoading] = useState(false)

  // Search
  const [searchQuery, setSearchQuery] = useState('')

  // OTP modal
  const [otpModal, setOtpModal] = useState<{ batchId: number; woreda: string; date: string } | null>(null)
  const [otpInput, setOtpInput] = useState('')
  const [verifying, setVerifying] = useState(false)

  // ── Load all in-progress batch customers ─────────────────────────────────────
  async function loadAllCustomers(batchList: any[]) {
    const active = batchList.filter(b => b.status === 'in_progress')
    if (active.length === 0) { setFlatCustomers([]); return }
    setCustomersLoading(true)
    try {
      const results = await Promise.all(
        active.map(batch =>
          getBatchCustomers(batch.id)
            .then(r => ({ batch, customers: r.data?.results ?? r.data ?? [] }))
            .catch(() => ({ batch, customers: [] }))
        )
      )
      setFlatCustomers(
        results.flatMap(({ batch, customers }) =>
          customers.map((c: any) => ({ customer: c, batch }))
        )
      )
    } finally {
      setCustomersLoading(false)
    }
  }

  const load = useCallback(async () => {
    try {
      const res = await getMyBatches()
      const batchList: any[] = res.data?.results ?? res.data ?? []
      setBatches(batchList)
      loadAllCustomers(batchList)
    } catch {
      Alert.alert('Error', 'Failed to load deliveries.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  // ── Search results ────────────────────────────────────────────────────────────
  const q = searchQuery.trim().toLowerCase()
  const isSearching = q.length >= 2

  const searchSections = useMemo(() => {
    if (!isSearching) return []
    const matched = flatCustomers.filter(({ customer }) =>
      (customer.customer_phone ?? '').toLowerCase().includes(q) ||
      (customer.customer_name ?? '').toLowerCase().includes(q) ||
      (customer.customer_id_no ?? '').toLowerCase().includes(q)
    )
    // Group by batch
    const map = new Map<number, { batch: any; customers: any[] }>()
    matched.forEach(({ customer, batch }) => {
      if (!map.has(batch.id)) map.set(batch.id, { batch, customers: [] })
      map.get(batch.id)!.customers.push(customer)
    })
    return [...map.values()].map(({ batch, customers }) => ({
      batchId: batch.id as number,
      woreda: (batch.woreda_name ?? '') as string,
      date: (batch.scheduled_date ?? '') as string,
      title: `${batch.woreda_name ?? 'Batch'} · ${batch.scheduled_date ?? ''}`,
      data: customers,
    }))
  }, [isSearching, q, flatCustomers])

  // ── Dispatch OTP ──────────────────────────────────────────────────────────────
  async function handleVerifyDispatch() {
    if (!otpModal || otpInput.length !== 6) {
      Alert.alert('Invalid OTP', 'Enter the 6-digit OTP from the store keeper.')
      return
    }
    setVerifying(true)
    try {
      await verifyDispatch(otpModal.batchId, otpInput)
      Alert.alert('✓ Dispatch Confirmed', 'Pickup verified. Delivery is now in progress.')
      setOtpModal(null); setOtpInput(''); load()
    } catch (err: any) {
      Alert.alert('Wrong OTP', err?.response?.data?.detail ?? 'Incorrect OTP.')
    } finally {
      setVerifying(false)
    }
  }

  async function handleComplete(batchId: number) {
    Alert.alert('Complete Delivery?', 'Mark this entire batch as completed?', [
      { text: 'Back', style: 'cancel' },
      {
        text: 'Complete', onPress: async () => {
          try { await completeDeliveryBatch(batchId); load() }
          catch { Alert.alert('Error', 'Failed to complete batch.') }
        },
      },
    ])
  }

  async function handleNotifyDelay(batchId: number) {
    Alert.alert(
      'Notify Customers of Delay?',
      'An SMS will be sent to all customers. The delivery will NOT be cancelled.',
      [
        { text: 'Back', style: 'cancel' },
        {
          text: 'Send SMS', onPress: async () => {
            try {
              const res = await notifyDelay(batchId)
              Alert.alert('Sent', res.data.detail ?? 'Customers notified.')
            } catch (err: any) {
              Alert.alert('Error', err?.response?.data?.detail ?? 'Failed to send.')
            }
          },
        },
      ]
    )
  }

  // ── Batch card renderer ───────────────────────────────────────────────────────
  function renderBatch({ item }: { item: any }) {
    const sc = STATUS_COLOR[item.status] ?? { bg: '#F3F4F6', text: '#6B7280', dot: '#9CA3AF' }
    const isPending = item.status === 'pending'
    const isInProgress = item.status === 'in_progress'
    const today = todayStr()
    const isToday = item.scheduled_date === today
    const isFuture = item.scheduled_date > today

    return (
      <View style={s.card}>
        <View style={s.cardHeader}>
          <View style={[s.dot, { backgroundColor: sc.dot }]} />
          <View style={{ flex: 1 }}>
            <Text style={s.woreda}>{item.woreda_name ?? 'Delivery'}</Text>
            {item.block_names?.length > 0 && (
              <Text style={s.blockNames}>📍 {item.block_names.join(' · ')}</Text>
            )}
          </View>
          <View style={[s.badge, { backgroundColor: sc.bg }]}>
            <Text style={[s.badgeText, { color: sc.text }]}>
              {item.status.replace('_', ' ')}
            </Text>
          </View>
        </View>

        <View style={[s.dateBanner, isToday && s.dateBannerToday]}>
          <Text style={[s.dateText, isToday && s.dateTodayText]}>
            📅 {item.scheduled_date}{isToday ? '  —  Today' : ''}
          </Text>
        </View>

        <View style={s.detailGrid}>
          {item.delivery_person_name && (
            <View style={s.detailRow}>
              <Text style={s.detailLabel}>Delivery Person</Text>
              <Text style={s.detailValue}>{item.delivery_person_name}</Text>
            </View>
          )}
          {item.driver_name && (
            <View style={s.detailRow}>
              <Text style={s.detailLabel}>Driver</Text>
              <Text style={s.detailValue}>{item.driver_name}</Text>
            </View>
          )}
          {item.vehicle && (
            <View style={s.detailRow}>
              <Text style={s.detailLabel}>Vehicle</Text>
              <Text style={s.detailValue}>🚗 {item.vehicle}</Text>
            </View>
          )}
          {item.product_name && (
            <View style={s.detailRow}>
              <Text style={s.detailLabel}>Product</Text>
              <Text style={s.detailValue}>📦 {item.product_name}</Text>
            </View>
          )}
          <View style={s.detailRow}>
            <Text style={s.detailLabel}>Customers</Text>
            <Text style={s.detailValue}>
              {item.pending_count} scheduled
              {item.org_order_count > 0 ? `  ·  ${item.org_order_count} org orders` : ''}
            </Text>
          </View>
        </View>

        {isPending && isFuture && (
          <View style={s.futureBanner}>
            <Text style={s.futureBannerText}>
              ⏳ Scheduled for {item.scheduled_date} — you can still enter the dispatch OTP when the store is ready
            </Text>
          </View>
        )}

        <View style={s.actions}>
          {isPending && (
            <TouchableOpacity
              style={s.primaryBtn}
              onPress={() => {
                setOtpModal({ batchId: item.id, woreda: item.woreda_name ?? '', date: item.scheduled_date })
                setOtpInput('')
              }}
            >
              <Text style={s.primaryBtnText}>🔑 Enter Store OTP to Start</Text>
            </TouchableOpacity>
          )}
          {isInProgress && (
            <TouchableOpacity
              style={s.primaryBtn}
              onPress={() => nav.navigate('BatchDetail', {
                batchId: item.id,
                woreda: item.woreda_name ?? '',
                date: item.scheduled_date,
              })}
            >
              <Text style={s.primaryBtnText}>📋 Deliver to Customers</Text>
            </TouchableOpacity>
          )}
          {isInProgress && (
            <TouchableOpacity style={s.successBtn} onPress={() => handleComplete(item.id)}>
              <Text style={s.successBtnText}>✓ Mark Complete</Text>
            </TouchableOpacity>
          )}
          {(isPending || isInProgress) && (
            <TouchableOpacity style={s.warnBtn} onPress={() => handleNotifyDelay(item.id)}>
              <Text style={s.warnBtnText}>📢 Notify Delay</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    )
  }

  const pending = batches.filter(b => b.status === 'pending').length
  const inProgress = batches.filter(b => b.status === 'in_progress').length

  return (
    <View style={s.root}>

      {/* ── Header ── */}
      <View style={[s.header, { paddingTop: insets.top + 12 }]}>
        <Text style={s.greeting}>My Deliveries</Text>
        <Text style={s.sub}>Hello, {fullName ?? 'Delivery Staff'}</Text>
        <View style={s.headerChips}>
          {inProgress > 0 && (
            <View style={[s.chip, { backgroundColor: '#3B82F620' }]}>
              <Text style={[s.chipText, { color: '#BFDBFE' }]}>{inProgress} in progress</Text>
            </View>
          )}
          {pending > 0 && (
            <View style={[s.chip, { backgroundColor: '#F59E0B20' }]}>
              <Text style={[s.chipText, { color: '#FDE68A' }]}>{pending} pending</Text>
            </View>
          )}
        </View>

        {/* Search bar */}
        <View style={s.searchBar}>
          <Text style={s.searchIcon}>🔍</Text>
          <TextInput
            style={s.searchInput}
            placeholder="Search customers by phone, name or ID…"
            placeholderTextColor="#81c784"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Text style={s.searchClear}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {loading ? (
        <View style={s.center}><ActivityIndicator size="large" color="#1B5C28" /></View>
      ) : isSearching ? (
        /* ── Search results view ── */
        <View style={{ flex: 1 }}>
          {customersLoading && (
            <View style={s.searchLoadingBar}>
              <ActivityIndicator size="small" color="#1B5C28" />
              <Text style={s.searchLoadingText}>Loading customers…</Text>
            </View>
          )}
          {searchSections.length === 0 && !customersLoading ? (
            <View style={s.empty}>
              <Text style={s.emptyIcon}>🔍</Text>
              <Text style={s.emptyText}>No customers found</Text>
              <Text style={s.emptyHint}>
                {inProgress === 0
                  ? 'No in-progress batches. Start a delivery first.'
                  : `No match for "${searchQuery}" in ${flatCustomers.length} customers.`}
              </Text>
            </View>
          ) : (
            <SectionList
              sections={searchSections}
              keyExtractor={(item, idx) => `${item.id}-${idx}`}
              renderSectionHeader={({ section }) => (
                <SearchSectionHeader
                  title={section.title}
                  batchId={section.batchId}
                  woreda={section.woreda}
                  date={section.date}
                  nav={nav}
                />
              )}
              renderItem={({ item, section }) => (
                <SearchCustomerRow
                  item={item}
                  batch={{ id: section.batchId, woreda_name: section.woreda, scheduled_date: section.date }}
                  onGo={() => nav.navigate('BatchDetail', {
                    batchId: section.batchId,
                    woreda: section.woreda,
                    date: section.date,
                  })}
                />
              )}
              contentContainerStyle={{ padding: 12, gap: 4, paddingBottom: insets.bottom + 20 }}
              stickySectionHeadersEnabled
              ListHeaderComponent={
                <Text style={s.resultsSummary}>
                  {searchSections.reduce((n, sec) => n + sec.data.length, 0)} customers in {searchSections.length} batch{searchSections.length !== 1 ? 'es' : ''}
                </Text>
              }
            />
          )}
        </View>
      ) : (
        /* ── Batch cards view ── */
        <FlatList
          data={batches}
          keyExtractor={b => String(b.id)}
          renderItem={renderBatch}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: insets.bottom + 80 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load() }} />
          }
          ListEmptyComponent={
            <View style={s.empty}>
              <Text style={s.emptyIcon}>📦</Text>
              <Text style={s.emptyText}>No deliveries assigned yet.</Text>
              <Text style={s.emptyHint}>Your scheduled deliveries will appear here once assigned by admin.</Text>
            </View>
          }
        />
      )}

      {/* ── Dispatch OTP Modal ── */}
      <Modal
        visible={!!otpModal}
        transparent
        animationType="slide"
        onRequestClose={() => { setOtpModal(null); setOtpInput('') }}
      >
        <View style={s.overlay}>
          <View style={s.modal}>
            <View style={s.modalHeader}>
              <View style={s.modalIconWrap}>
                <Text style={s.modalIcon}>🔑</Text>
              </View>
              <Text style={s.modalTitle}>Store Dispatch OTP</Text>
              <Text style={s.modalSub}>
                Enter the 6-digit OTP given to you by the store keeper to confirm goods pickup and start delivery.
              </Text>
              {otpModal && (
                <View style={s.modalBatchInfo}>
                  <Text style={s.modalBatchText}>📍 {otpModal.woreda}  ·  📅 {otpModal.date}</Text>
                </View>
              )}
            </View>

            <TextInput
              style={s.otpInput}
              placeholder="0 0 0 0 0 0"
              placeholderTextColor="#D1D5DB"
              value={otpInput}
              onChangeText={t => setOtpInput(t.replace(/\D/g, '').slice(0, 6))}
              keyboardType="numeric"
              maxLength={6}
              autoFocus
            />
            <Text style={s.otpHint}>{otpInput.length}/6 digits entered</Text>

            <TouchableOpacity
              style={[s.confirmBtn, (verifying || otpInput.length !== 6) && s.disabledBtn]}
              onPress={handleVerifyDispatch}
              disabled={verifying || otpInput.length !== 6}
            >
              {verifying
                ? <ActivityIndicator size="small" color="#fff" />
                : <Text style={s.confirmBtnText}>Confirm Pickup & Start Delivery</Text>}
            </TouchableOpacity>

            <TouchableOpacity
              style={s.backBtn}
              onPress={() => { setOtpModal(null); setOtpInput('') }}
            >
              <Text style={s.backBtnText}>Back</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F4F6' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  // Header
  header: { backgroundColor: '#1B5C28', paddingBottom: 16, paddingHorizontal: 20 },
  greeting: { color: '#fff', fontSize: 20, fontWeight: '800' },
  sub: { color: '#a5d6a7', fontSize: 13, marginTop: 2 },
  headerChips: { flexDirection: 'row', gap: 8, marginTop: 10 },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  chipText: { fontSize: 12, fontWeight: '600' },

  // Search bar
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#2d7a3a', borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 9, marginTop: 12,
  },
  searchIcon: { fontSize: 14 },
  searchInput: { flex: 1, color: '#fff', fontSize: 14, fontWeight: '500' },
  searchClear: { color: '#a5d6a7', fontSize: 15, fontWeight: '700', paddingLeft: 4 },

  // Search results
  searchLoadingBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#e8f5e9', padding: 10, paddingHorizontal: 16,
  },
  searchLoadingText: { fontSize: 12, color: '#6B7280' },
  resultsSummary: {
    fontSize: 11, color: '#9CA3AF', fontWeight: '600',
    paddingHorizontal: 4, paddingBottom: 8,
    textTransform: 'uppercase', letterSpacing: 0.6,
  },

  // Card
  card: {
    backgroundColor: '#fff', borderRadius: 16, padding: 16,
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
  dot: { width: 9, height: 9, borderRadius: 5, marginTop: 4 },
  woreda: { fontSize: 15, fontWeight: '800', color: '#111827' },
  blockNames: { fontSize: 11, color: '#6B7280', marginTop: 2 },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: '700' },

  dateBanner: {
    backgroundColor: '#F9FAFB', borderRadius: 8, paddingVertical: 6,
    paddingHorizontal: 10, marginBottom: 10,
  },
  dateBannerToday: { backgroundColor: '#ECFDF5' },
  dateText: { fontSize: 12, color: '#6B7280', fontWeight: '600' },
  dateTodayText: { color: '#065F46' },

  detailGrid: { gap: 5, marginBottom: 10 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  detailLabel: { fontSize: 12, color: '#9CA3AF', fontWeight: '500', flex: 1 },
  detailValue: { fontSize: 12, color: '#374151', fontWeight: '600', flex: 2, textAlign: 'right' },

  futureBanner: {
    backgroundColor: '#FEF9C3', borderRadius: 8, paddingVertical: 7,
    paddingHorizontal: 10, marginBottom: 10,
  },
  futureBannerText: { fontSize: 11, color: '#854D0E', lineHeight: 16 },

  actions: { gap: 8, marginTop: 4 },
  primaryBtn: {
    backgroundColor: '#1B5C28', borderRadius: 10,
    paddingVertical: 11, alignItems: 'center',
  },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  successBtn: {
    backgroundColor: '#ECFDF5', borderRadius: 10, borderWidth: 1,
    borderColor: '#A7F3D0', paddingVertical: 10, alignItems: 'center',
  },
  successBtnText: { color: '#065F46', fontWeight: '700', fontSize: 13 },
  warnBtn: {
    backgroundColor: '#FFFBEB', borderRadius: 10, borderWidth: 1,
    borderColor: '#FDE68A', paddingVertical: 10, alignItems: 'center',
  },
  warnBtnText: { color: '#92400E', fontWeight: '600', fontSize: 13 },

  empty: { alignItems: 'center', paddingTop: 80, paddingHorizontal: 32 },
  emptyIcon: { fontSize: 52, marginBottom: 12 },
  emptyText: { color: '#374151', fontSize: 15, fontWeight: '700', textAlign: 'center', marginBottom: 6 },
  emptyHint: { color: '#9CA3AF', fontSize: 13, textAlign: 'center', lineHeight: 18 },

  // OTP Modal
  overlay: { flex: 1, backgroundColor: '#00000070', justifyContent: 'flex-end' },
  modal: {
    backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28,
    padding: 28, paddingBottom: 40,
  },
  modalHeader: { alignItems: 'center', marginBottom: 24 },
  modalIconWrap: {
    width: 60, height: 60, borderRadius: 30,
    backgroundColor: '#EDE9FE', alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  modalIcon: { fontSize: 28 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#111827', marginBottom: 6 },
  modalSub: { fontSize: 13, color: '#6B7280', textAlign: 'center', lineHeight: 20, marginBottom: 10 },
  modalBatchInfo: {
    backgroundColor: '#F3F4F6', borderRadius: 10,
    paddingVertical: 6, paddingHorizontal: 14,
  },
  modalBatchText: { fontSize: 12, color: '#374151', fontWeight: '600' },
  otpInput: {
    borderWidth: 2, borderColor: '#E5E7EB', borderRadius: 16,
    paddingVertical: 18, textAlign: 'center', fontSize: 36, fontWeight: '800',
    letterSpacing: 12, color: '#1B5C28', backgroundColor: '#F9FAFB', marginBottom: 6,
  },
  otpHint: { textAlign: 'center', fontSize: 11, color: '#9CA3AF', marginBottom: 20 },
  confirmBtn: {
    backgroundColor: '#1B5C28', borderRadius: 14,
    paddingVertical: 14, alignItems: 'center', marginBottom: 10,
  },
  disabledBtn: { opacity: 0.45 },
  confirmBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  backBtn: {
    backgroundColor: '#F3F4F6', borderRadius: 14,
    paddingVertical: 13, alignItems: 'center',
  },
  backBtnText: { color: '#6B7280', fontWeight: '700', fontSize: 14 },
})

// ─── Search result row styles ─────────────────────────────────────────────────
const r = StyleSheet.create({
  row: {
    backgroundColor: '#fff', borderRadius: 12, padding: 12,
    flexDirection: 'row', alignItems: 'center', gap: 10,
    marginBottom: 6,
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  rowDone: { opacity: 0.6 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  name: { fontSize: 14, fontWeight: '800', color: '#111827', flexShrink: 1 },
  phone: { fontSize: 12, color: '#1B5C28', fontWeight: '600', marginBottom: 2 },
  idNo: { fontSize: 11, color: '#9CA3AF', marginBottom: 2 },
  product: { fontSize: 11, color: '#6B7280', marginTop: 2 },
  doneTag: { backgroundColor: '#D1FAE5', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  doneTagText: { color: '#065F46', fontSize: 10, fontWeight: '700' },
  pendingTag: { backgroundColor: '#FEF3C7', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
  pendingTagText: { color: '#92400E', fontSize: 10, fontWeight: '700' },
  goBtn: {
    backgroundColor: '#1B5C28', borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 9,
  },
  goBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  sectionHeader: {
    backgroundColor: '#e8f5e9', borderRadius: 10, padding: 10,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 6, marginTop: 8,
  },
  sectionTitle: { fontSize: 12, fontWeight: '800', color: '#3730A3', flex: 1 },
  sectionLink: { fontSize: 11, color: '#2d7a3a', fontWeight: '700' },
})
