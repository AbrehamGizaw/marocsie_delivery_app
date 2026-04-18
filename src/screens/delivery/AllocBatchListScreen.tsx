import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  View, Text, FlatList, SectionList, TouchableOpacity, StyleSheet,
  RefreshControl, Alert, ActivityIndicator, TextInput, Modal,
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import type { AllocBatchStackParams } from '../../navigation/types'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { getMyAllocBatches, confirmAllocDispatch, getBlockCustomers } from '../../api/delivery'
import { useAuth } from '../../context/AuthContext'

type Nav = NativeStackNavigationProp<AllocBatchStackParams>

// ─── Customer row in cross-block search results ───────────────────────────────
function SearchCustomerRow({ item, onGo }: { item: any; onGo: () => void }) {
  const isDelivered = item.status === 'delivered'
  return (
    <View style={[r.row, isDelivered && r.rowDone]}>
      <View style={{ flex: 1 }}>
        <View style={r.nameRow}>
          <Text style={r.name}>{item.name}</Text>
          {isDelivered
            ? <View style={r.doneTag}><Text style={r.doneTagText}>✓ Done</Text></View>
            : <View style={r.pendingTag}><Text style={r.pendingTagText}>Pending</Text></View>}
        </View>
        {item.phone ? <Text style={r.phone}>📞 {item.phone}</Text> : null}
        <Text style={r.meta}>
          {item.type === 'org' ? '🏢 Org' : `👤 ${item.family_size > 1 ? `Family of ${item.family_size}` : 'Individual'}`}
        </Text>
        {(item.products ?? []).map((p: any, i: number) => (
          <Text key={i} style={r.product}>
            📦 {p.product_name}  ·  {parseFloat(p.qty).toLocaleString()} {p.unit ?? 'units'}
          </Text>
        ))}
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
function SearchSectionHeader({ title, batchId, blockName, woredaName, nav }: {
  title: string; batchId: number; blockName: string; woredaName: string; nav: Nav
}) {
  return (
    <TouchableOpacity
      style={r.sectionHeader}
      onPress={() => nav.navigate('AllocBatchDetail', { batchId, blockName, woredaName })}
    >
      <Text style={r.sectionTitle}>{title}</Text>
      <Text style={r.sectionLink}>Open block →</Text>
    </TouchableOpacity>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Dispatch OTP modal
// ─────────────────────────────────────────────────────────────────────────────
function DispatchOtpModal({ batch, onClose, onConfirmed }: {
  batch: any; onClose: () => void; onConfirmed: () => void
}) {
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleConfirm() {
    if (otp.length !== 6) {
      Alert.alert('Invalid OTP', 'Enter the 6-digit dispatch OTP given by the storekeeper.')
      return
    }
    setLoading(true)
    try {
      await confirmAllocDispatch(batch.id, otp)
      Alert.alert('✓ Dispatch Confirmed', 'Customer OTPs have been sent. You can now start delivering.')
      onConfirmed(); onClose()
    } catch (err: any) {
      Alert.alert('Wrong OTP', err?.response?.data?.detail ?? 'Incorrect OTP. Check with the storekeeper.')
    } finally {
      setLoading(false)
    }
  }

  const blockName = batch.block_name ?? batch.block ?? '—'
  const woredaName = batch.woreda_name ?? batch.woreda ?? '—'

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={d.overlay}>
        <View style={d.sheet}>
          <Text style={d.sheetTitle}>Confirm Dispatch</Text>
          <Text style={d.sheetSub}>
            Enter the 6-digit OTP the storekeeper gave you for{' '}
            <Text style={{ fontWeight: '800' }}>{blockName}</Text>, {woredaName}.
          </Text>
          <TextInput
            style={d.otpInput}
            placeholder="0  0  0  0  0  0"
            placeholderTextColor="#D1D5DB"
            value={otp}
            onChangeText={t => setOtp(t.replace(/\D/g, '').slice(0, 6))}
            keyboardType="numeric"
            maxLength={6}
            autoFocus
          />
          <Text style={d.otpHint}>{otp.length}/6 digits</Text>
          <View style={d.btnRow}>
            <TouchableOpacity style={d.backBtn} onPress={onClose}>
              <Text style={d.backBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[d.confirmBtn, (loading || otp.length !== 6) && d.disabled]}
              onPress={handleConfirm}
              disabled={loading || otp.length !== 6}
            >
              {loading
                ? <ActivityIndicator size="small" color="#fff" />
                : <Text style={d.confirmBtnText}>Confirm Dispatch →</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Batch card
// ─────────────────────────────────────────────────────────────────────────────
function BatchCard({ item, onOpen, onDispatch }: {
  item: any; onOpen: () => void; onDispatch: () => void
}) {
  const dispatched = !!item.dispatch_confirmed_at
  const blockName = item.block_name ?? item.block ?? '—'
  const woredaName = item.woreda_name ?? item.woreda ?? '—'
  const deliveredCount = item.delivered_count ?? 0
  const totalCustomers = item.customer_count ?? item.total_customers ?? 0
  const progress = totalCustomers > 0 ? deliveredCount / totalCustomers : 0
  const productNames: string[] = (item.items ?? []).map((i: any) => i.product_name).filter(Boolean)

  return (
    <View style={s.card}>
      <View style={[s.statusStrip, dispatched ? s.stripActive : s.stripPending]} />
      <View style={s.cardBody}>
        <View style={s.cardTop}>
          <View style={{ flex: 1 }}>
            <Text style={s.blockName}>📍 {blockName}</Text>
            <Text style={s.woredaName}>{woredaName}</Text>
          </View>
          <View style={[s.badge, dispatched ? s.badgeActive : s.badgePending]}>
            <Text style={[s.badgeText, dispatched ? s.badgeTextActive : s.badgeTextPending]}>
              {dispatched ? 'Active' : 'Awaiting Dispatch'}
            </Text>
          </View>
        </View>
        {productNames.length > 0 && (
          <Text style={s.products}>📦 {productNames.join('  ·  ')}</Text>
        )}
        {dispatched && totalCustomers > 0 && (
          <View style={s.progressSection}>
            <View style={s.progressRow}>
              <View style={s.progressTrack}>
                <View style={[s.progressFill, { width: `${Math.round(progress * 100)}%` as any }]} />
              </View>
              <Text style={s.progressLabel}>{deliveredCount}/{totalCustomers}</Text>
            </View>
            <Text style={s.progressSub}>customers delivered</Text>
          </View>
        )}
        {!dispatched && totalCustomers > 0 && (
          <Text style={s.customerCount}>👥 {totalCustomers} customers in block</Text>
        )}
        {item.date && <Text style={s.dateText}>📅 {item.date}</Text>}
        {dispatched ? (
          <TouchableOpacity style={s.openBtn} onPress={onOpen}>
            <Text style={s.openBtnText}>📋 Start Delivering</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={s.dispatchBtn} onPress={onDispatch}>
            <Text style={s.dispatchBtnText}>🔑 Enter Dispatch OTP</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main screen
// ─────────────────────────────────────────────────────────────────────────────
export default function AllocBatchListScreen() {
  const nav = useNavigation<Nav>()
  const { fullName } = useAuth()
  const insets = useSafeAreaInsets()

  const [batches, setBatches] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [dispatchTarget, setDispatchTarget] = useState<any | null>(null)

  // Cross-block customer index
  const [flatCustomers, setFlatCustomers] = useState<Array<{ customer: any; batch: any }>>([])
  const [customersLoading, setCustomersLoading] = useState(false)

  // Search
  const [searchQuery, setSearchQuery] = useState('')

  // ── Load block customers for all dispatched batches ───────────────────────────
  async function loadAllCustomers(batchList: any[]) {
    const dispatched = batchList.filter(b => !!b.dispatch_confirmed_at)
    if (dispatched.length === 0) { setFlatCustomers([]); return }
    setCustomersLoading(true)
    try {
      const results = await Promise.all(
        dispatched.map(batch =>
          getBlockCustomers(batch.id)
            .then(r => ({ batch, customers: r.data?.customers ?? [] }))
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
      const res = await getMyAllocBatches()
      const all: any[] = res.data?.results ?? res.data ?? []
      const active = all.filter(b => !['returned', 'completed', 'cancelled'].includes(b.status))
      setBatches(active)
      loadAllCustomers(active)
    } catch {
      Alert.alert('Error', 'Failed to load block batches.')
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
      (customer.phone ?? '').toLowerCase().includes(q) ||
      (customer.name ?? '').toLowerCase().includes(q)
    )
    const map = new Map<number, { batch: any; customers: any[] }>()
    matched.forEach(({ customer, batch }) => {
      if (!map.has(batch.id)) map.set(batch.id, { batch, customers: [] })
      map.get(batch.id)!.customers.push(customer)
    })
    return [...map.values()].map(({ batch, customers }) => ({
      batchId: batch.id as number,
      blockName: (batch.block_name ?? batch.block ?? '') as string,
      woredaName: (batch.woreda_name ?? batch.woreda ?? '') as string,
      title: `${batch.block_name ?? 'Block'} · ${batch.woreda_name ?? ''}`,
      data: customers,
    }))
  }, [isSearching, q, flatCustomers])

  const active = batches.filter(b => !!b.dispatch_confirmed_at)
  const pending = batches.filter(b => !b.dispatch_confirmed_at)

  return (
    <View style={s.root}>

      {/* ── Header ── */}
      <View style={[s.header, { paddingTop: insets.top + 16 }]}>
        <Text style={s.headerGreeting}>Block Deliveries</Text>
        <Text style={s.headerSub}>{fullName}</Text>
        <View style={s.chipRow}>
          <View style={s.chip}>
            <Text style={s.chipNum}>{active.length}</Text>
            <Text style={s.chipLabel}>Active</Text>
          </View>
          <View style={[s.chip, s.chipAmber]}>
            <Text style={[s.chipNum, s.chipNumAmber]}>{pending.length}</Text>
            <Text style={[s.chipLabel, s.chipLabelAmber]}>Awaiting Dispatch</Text>
          </View>
        </View>

        {/* Search bar */}
        <View style={s.searchBar}>
          <Text style={s.searchIcon}>🔍</Text>
          <TextInput
            style={s.searchInput}
            placeholder="Search customers by name or phone…"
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
            <View style={s.emptyBox}>
              <Text style={s.emptyIcon}>🔍</Text>
              <Text style={s.emptyTitle}>No customers found</Text>
              <Text style={s.emptySub}>
                {active.length === 0
                  ? 'No dispatched batches yet. Confirm dispatch OTP first.'
                  : `No match for "${searchQuery}" across ${flatCustomers.length} customers.`}
              </Text>
            </View>
          ) : (
            <SectionList
              sections={searchSections}
              keyExtractor={(item, idx) => `${item.type}-${item.id}-${idx}`}
              renderSectionHeader={({ section }) => (
                <SearchSectionHeader
                  title={section.title}
                  batchId={section.batchId}
                  blockName={section.blockName}
                  woredaName={section.woredaName}
                  nav={nav}
                />
              )}
              renderItem={({ item, section }) => (
                <SearchCustomerRow
                  item={item}
                  onGo={() => nav.navigate('AllocBatchDetail', {
                    batchId: section.batchId,
                    blockName: section.blockName,
                    woredaName: section.woredaName,
                  })}
                />
              )}
              contentContainerStyle={{ padding: 12, gap: 4, paddingBottom: insets.bottom + 20 }}
              stickySectionHeadersEnabled
              ListHeaderComponent={
                <Text style={s.resultsSummary}>
                  {searchSections.reduce((n, sec) => n + sec.data.length, 0)} customers in {searchSections.length} block{searchSections.length !== 1 ? 's' : ''}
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
          renderItem={({ item }) => (
            <BatchCard
              item={item}
              onOpen={() => nav.navigate('AllocBatchDetail', {
                batchId: item.id,
                blockName: item.block_name ?? item.block ?? '',
                woredaName: item.woreda_name ?? item.woreda ?? '',
              })}
              onDispatch={() => setDispatchTarget(item)}
            />
          )}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: insets.bottom + 20 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load() }} />
          }
          ListEmptyComponent={
            <View style={s.emptyBox}>
              <Text style={s.emptyIcon}>📭</Text>
              <Text style={s.emptyTitle}>No block batches assigned</Text>
              <Text style={s.emptySub}>The storekeeper will assign block deliveries to you.</Text>
            </View>
          }
        />
      )}

      {dispatchTarget && (
        <DispatchOtpModal
          batch={dispatchTarget}
          onClose={() => setDispatchTarget(null)}
          onConfirmed={load}
        />
      )}
    </View>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F4F6' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  header: { backgroundColor: '#1B5C28', paddingHorizontal: 20, paddingBottom: 16 },
  headerGreeting: { color: '#fff', fontSize: 20, fontWeight: '800' },
  headerSub: { color: '#a5d6a7', fontSize: 13, marginTop: 2, marginBottom: 14 },
  chipRow: { flexDirection: 'row', gap: 10 },
  chip: {
    backgroundColor: '#ffffff20', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 8, alignItems: 'center',
  },
  chipAmber: { backgroundColor: '#F59E0B30' },
  chipNum: { color: '#fff', fontSize: 18, fontWeight: '800' },
  chipNumAmber: { color: '#FDE68A' },
  chipLabel: { color: '#a5d6a7', fontSize: 11, fontWeight: '600' },
  chipLabelAmber: { color: '#FDE68A' },

  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#2d7a3a', borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 9, marginTop: 14,
  },
  searchIcon: { fontSize: 14 },
  searchInput: { flex: 1, color: '#fff', fontSize: 14, fontWeight: '500' },
  searchClear: { color: '#a5d6a7', fontSize: 15, fontWeight: '700', paddingLeft: 4 },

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

  card: {
    backgroundColor: '#fff', borderRadius: 16, flexDirection: 'row',
    overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
  },
  statusStrip: { width: 5 },
  stripActive: { backgroundColor: '#10B981' },
  stripPending: { backgroundColor: '#F59E0B' },
  cardBody: { flex: 1, padding: 14 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 8 },
  blockName: { fontSize: 15, fontWeight: '800', color: '#111827' },
  woredaName: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  badge: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  badgePending: { backgroundColor: '#FEF3C7' },
  badgeActive: { backgroundColor: '#D1FAE5' },
  badgeText: { fontSize: 11, fontWeight: '700' },
  badgeTextPending: { color: '#92400E' },
  badgeTextActive: { color: '#065F46' },
  products: { fontSize: 12, color: '#6B7280', marginBottom: 8 },
  customerCount: { fontSize: 12, color: '#6B7280', marginBottom: 6 },
  dateText: { fontSize: 11, color: '#9CA3AF', marginBottom: 10 },
  progressSection: { marginBottom: 10 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  progressTrack: { flex: 1, height: 6, backgroundColor: '#E5E7EB', borderRadius: 3 },
  progressFill: { height: 6, backgroundColor: '#10B981', borderRadius: 3 },
  progressLabel: { fontSize: 12, fontWeight: '700', color: '#111827', minWidth: 36 },
  progressSub: { fontSize: 11, color: '#9CA3AF' },
  openBtn: {
    backgroundColor: '#1B5C28', borderRadius: 10, paddingVertical: 10, alignItems: 'center',
  },
  openBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  dispatchBtn: {
    backgroundColor: '#F59E0B', borderRadius: 10, paddingVertical: 10, alignItems: 'center',
  },
  dispatchBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },

  emptyBox: { alignItems: 'center', paddingTop: 80, paddingHorizontal: 32 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#374151', marginBottom: 6 },
  emptySub: { fontSize: 13, color: '#9CA3AF', textAlign: 'center', lineHeight: 20 },
})

// Dispatch OTP modal styles
const d = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#00000070', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28,
    padding: 28, paddingBottom: 40,
  },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: '#111827', marginBottom: 8 },
  sheetSub: { fontSize: 13, color: '#6B7280', lineHeight: 20, marginBottom: 24 },
  otpInput: {
    borderWidth: 2, borderColor: '#1B5C28', borderRadius: 16,
    paddingVertical: 20, textAlign: 'center', fontSize: 38, fontWeight: '900',
    letterSpacing: 14, color: '#1B5C28', backgroundColor: '#e8f5e9', marginBottom: 6,
  },
  otpHint: { textAlign: 'center', fontSize: 12, color: '#9CA3AF', marginBottom: 24 },
  btnRow: { flexDirection: 'row', gap: 10 },
  backBtn: {
    flex: 1, paddingVertical: 13, borderRadius: 12,
    backgroundColor: '#F3F4F6', alignItems: 'center',
  },
  backBtnText: { color: '#6B7280', fontWeight: '700', fontSize: 14 },
  confirmBtn: {
    flex: 2, paddingVertical: 13, borderRadius: 12,
    backgroundColor: '#1B5C28', alignItems: 'center',
  },
  confirmBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  disabled: { opacity: 0.4 },
})

// Search result styles
const r = StyleSheet.create({
  row: {
    backgroundColor: '#fff', borderRadius: 12, padding: 12,
    flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6,
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  rowDone: { opacity: 0.6 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  name: { fontSize: 14, fontWeight: '800', color: '#111827', flexShrink: 1 },
  phone: { fontSize: 12, color: '#1B5C28', fontWeight: '600', marginBottom: 2 },
  meta: { fontSize: 11, color: '#9CA3AF', marginBottom: 3 },
  product: { fontSize: 11, color: '#6B7280' },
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
