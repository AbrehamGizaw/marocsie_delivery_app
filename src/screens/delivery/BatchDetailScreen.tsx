import { useEffect, useState, useCallback } from 'react'
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, RefreshControl, TextInput,
  Modal, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native'
import { useRoute } from '@react-navigation/native'
import type { RouteProp } from '@react-navigation/native'
import type { DeliveryStackParams } from '../../navigation/types'
import { getBatchCustomers, verifyReceipt, markDelivered } from '../../api/delivery'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

type Route = RouteProp<DeliveryStackParams, 'BatchDetail'>

const PAYMENT_METHODS = [
  { value: 'cash',     label: 'Cash',     color: '#10B981', icon: '💵' },
  { value: 'cbe',      label: 'CBE',      color: '#3B82F6', icon: '🏦' },
  { value: 'telebirr', label: 'Telebirr', color: '#8B5CF6', icon: '📱' },
  { value: 'waived',   label: 'Waived',   color: '#6B7280', icon: '✓' },
]

// ─────────────────────────────────────────────────────────────────────────────
// Delivery Form Modal — single form: info (read-only) + OTP + payment
// ─────────────────────────────────────────────────────────────────────────────
function DeliveryFormModal({ alloc, onClose, onDone }: {
  alloc: any
  onClose: () => void
  onDone: () => void
}) {
  const [otpInput, setOtpInput]   = useState('')
  const [pm, setPm]               = useState('cash')
  const [txRef, setTxRef]         = useState('')
  const [submitting, setSubmitting] = useState(false)

  const needsTxRef = ['cbe', 'telebirr'].includes(pm)
  const qty    = parseFloat(alloc.quantity || 0)
  const price  = parseFloat(alloc.price_per_unit || 0)
  const amount = qty * price

  async function handleConfirm() {
    if (needsTxRef && !txRef.trim()) {
      Alert.alert('Required', 'Enter the transaction reference for this payment.')
      return
    }
    setSubmitting(true)
    try {
      await markDelivered(alloc.id, {
        payment_method: pm,
        ...(otpInput.length === 6 ? {} : {}),   // OTP goes to verifyReceipt separately
        ...(txRef.trim() ? { transaction_ref: txRef.trim() } : {}),
      })
      // Verify OTP if provided (non-blocking — delivery is already recorded)
      if (otpInput.length === 6) {
        try { await verifyReceipt(alloc.id, otpInput) } catch { /* OTP mismatch is non-fatal here */ }
      }
      Alert.alert('✓ Delivered', `Delivery recorded for ${alloc.customer_name}.`)
      onDone()
      onClose()
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.detail ?? 'Failed to record delivery.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={f.overlay}>
          <View style={f.sheet}>
            <ScrollView showsVerticalScrollIndicator={false}>

              {/* ── Customer + product summary (read-only) ── */}
              <View style={f.summaryHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={f.custName}>{alloc.customer_name}</Text>
                  {alloc.customer_id_no ? <Text style={f.custId}>ID: {alloc.customer_id_no}</Text> : null}
                  {alloc.customer_phone ? <Text style={f.custPhone}>📞 {alloc.customer_phone}</Text> : null}
                </View>
                <View style={f.amountBadge}>
                  <Text style={f.amountBadgeLabel}>Total</Text>
                  <Text style={f.amountBadgeValue}>{amount.toLocaleString()} ETB</Text>
                </View>
              </View>

              <View style={f.infoCard}>
                <View style={f.infoRow}>
                  <Text style={f.infoLabel}>Product</Text>
                  <Text style={f.infoValue}>{alloc.product_name}</Text>
                </View>
                <View style={f.divider} />
                <View style={f.infoRow}>
                  <Text style={f.infoLabel}>Quantity</Text>
                  <Text style={f.infoValue}>{qty.toLocaleString()} {alloc.product_unit || 'units'}</Text>
                </View>
                <View style={f.divider} />
                <View style={f.infoRow}>
                  <Text style={f.infoLabel}>Unit Price</Text>
                  <Text style={f.infoValue}>{price.toLocaleString()} ETB</Text>
                </View>
                <View style={f.divider} />
                <View style={f.infoRow}>
                  <Text style={f.infoLabel}>Amount Due</Text>
                  <Text style={[f.infoValue, f.amountHighlight]}>{amount.toLocaleString()} ETB</Text>
                </View>
              </View>

              {/* ── Customer OTP ── */}
              <Text style={f.sectionLabel}>Customer OTP (from SMS)</Text>
              <TextInput
                style={f.otpInput}
                placeholder="0  0  0  0  0  0"
                placeholderTextColor="#D1D5DB"
                value={otpInput}
                onChangeText={t => setOtpInput(t.replace(/\D/g, '').slice(0, 6))}
                keyboardType="numeric"
                maxLength={6}
              />
              <Text style={f.otpHint}>{otpInput.length}/6  ·  OTP is optional if customer doesn't have it</Text>

              {/* ── Payment method ── */}
              <Text style={[f.sectionLabel, { marginTop: 18 }]}>Payment Method *</Text>
              <View style={f.methodGrid}>
                {PAYMENT_METHODS.map(m => {
                  const sel = pm === m.value
                  return (
                    <TouchableOpacity
                      key={m.value}
                      style={[f.methodBtn, sel && { backgroundColor: m.color, borderColor: m.color }]}
                      onPress={() => { setPm(m.value); setTxRef('') }}
                    >
                      <Text style={f.methodIcon}>{m.icon}</Text>
                      <Text style={[f.methodLabel, sel && { color: '#fff' }]}>{m.label}</Text>
                    </TouchableOpacity>
                  )
                })}
              </View>

              {/* ── Transaction reference — CBE / Telebirr only ── */}
              {needsTxRef && (
                <>
                  <Text style={[f.sectionLabel, { marginTop: 16 }]}>Transaction Reference *</Text>
                  <TextInput
                    style={f.txInput}
                    placeholder={pm === 'cbe' ? 'CBE transaction ID (e.g. FT12345678)' : 'Telebirr transaction ID'}
                    placeholderTextColor="#9CA3AF"
                    value={txRef}
                    onChangeText={setTxRef}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </>
              )}

              {/* ── Buttons ── */}
              <View style={[f.btnRow, { marginTop: 24 }]}>
                <TouchableOpacity style={f.backBtn} onPress={onClose}>
                  <Text style={f.backBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[f.primaryBtn, f.successBtn, (submitting || (needsTxRef && !txRef.trim())) && f.disabled]}
                  onPress={handleConfirm}
                  disabled={submitting || (needsTxRef && !txRef.trim())}
                >
                  {submitting
                    ? <ActivityIndicator size="small" color="#fff" />
                    : <Text style={f.primaryBtnText}>✓ Confirm Delivery</Text>}
                </TouchableOpacity>
              </View>

            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Customer card (list item)
// ─────────────────────────────────────────────────────────────────────────────
function CustomerCard({ item, onDeliver }: { item: any; onDeliver: () => void }) {
  const isDelivered = item.status === 'delivered'
  const amount = parseFloat(item.price_per_unit || 0) * parseFloat(item.quantity || 0)

  return (
    <View style={[s.card, isDelivered && s.cardDone]}>
      {/* Header */}
      <View style={s.cardTop}>
        <View style={{ flex: 1 }}>
          <Text style={s.custName}>{item.customer_name}</Text>
          {item.customer_id_no && (
            <Text style={s.custId}>ID: {item.customer_id_no}</Text>
          )}
        </View>
        {isDelivered ? (
          <View style={s.doneBadge}>
            <Text style={s.doneBadgeText}>{item.otp_verified ? '🔐 Verified' : '✓ Delivered'}</Text>
          </View>
        ) : (
          <View style={s.pendingBadge}>
            <Text style={s.pendingBadgeText}>{item.status}</Text>
          </View>
        )}
      </View>

      {/* Product row */}
      <View style={s.productRow}>
        <Text style={s.productText}>
          📦 {item.product_name}
          {'  ·  '}
          {parseFloat(item.quantity).toLocaleString()} {item.product_unit || 'units'}
        </Text>
        {amount > 0 && (
          <Text style={s.amountText}>{amount.toLocaleString()} ETB</Text>
        )}
      </View>

      {/* Delivered: show payment info */}
      {isDelivered && (
        <View style={s.payRow}>
          <Text style={s.payText}>
            💳 {(item.payment_method ?? 'cash').replace('_', ' ')}
            {item.transaction_ref ? `  ·  Ref: ${item.transaction_ref}` : ''}
          </Text>
        </View>
      )}

      {/* Pending: deliver button */}
      {!isDelivered && (
        <TouchableOpacity style={s.deliverBtn} onPress={onDeliver}>
          <Text style={s.deliverBtnText}>Fill Delivery Form</Text>
        </TouchableOpacity>
      )}
    </View>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main screen
// ─────────────────────────────────────────────────────────────────────────────
export default function BatchDetailScreen() {
  const { params } = useRoute<Route>()
  const { batchId, woreda, date } = params
  const insets = useSafeAreaInsets()

  const [customers, setCustomers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [activeAlloc, setActiveAlloc] = useState<any | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const load = useCallback(async () => {
    try {
      const res = await getBatchCustomers(batchId)
      setCustomers(res.data?.results ?? res.data ?? [])
    } catch {
      Alert.alert('Error', 'Failed to load customers.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [batchId])

  useEffect(() => { load() }, [load])

  const delivered = customers.filter(c => c.status === 'delivered').length
  const total = customers.length
  const progress = total > 0 ? delivered / total : 0

  const q = searchQuery.trim().toLowerCase()
  const displayCustomers = q.length >= 2
    ? customers.filter(c =>
        (c.customer_name ?? '').toLowerCase().includes(q) ||
        (c.customer_phone ?? '').toLowerCase().includes(q) ||
        (c.customer_id_no ?? '').toLowerCase().includes(q)
      )
    : customers

  return (
    <View style={s.root}>
      {/* ── Header ── */}
      <View style={[s.header, { paddingTop: insets.top + 12 }]}>
        <Text style={s.headerTitle}>{woreda}</Text>
        <Text style={s.headerSub}>{date}</Text>

        {/* Progress */}
        <View style={s.progressRow}>
          <View style={s.progressTrack}>
            <View style={[s.progressFill, { width: `${Math.round(progress * 100)}%` as any }]} />
          </View>
          <Text style={s.progressLabel}>{delivered}/{total} delivered</Text>
        </View>

        {/* Search bar */}
        <View style={s.searchBar}>
          <Text style={s.searchIcon}>🔍</Text>
          <TextInput
            style={s.searchInput}
            placeholder="Search by name, phone or ID…"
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
      ) : (
        <FlatList
          data={displayCustomers}
          keyExtractor={c => String(c.id)}
          renderItem={({ item }) => (
            <CustomerCard
              item={item}
              onDeliver={() => setActiveAlloc(item)}
            />
          )}
          contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: insets.bottom + 20 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => { setRefreshing(true); load() }}
            />
          }
          ListEmptyComponent={
            <Text style={s.empty}>
              {q.length >= 2 ? `No customers match "${searchQuery}".` : 'No customers in this batch.'}
            </Text>
          }
        />
      )}

      {activeAlloc && (
        <DeliveryFormModal
          alloc={activeAlloc}
          onClose={() => setActiveAlloc(null)}
          onDone={load}
        />
      )}
    </View>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Styles — list + header
// ─────────────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F3F4F6' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    backgroundColor: '#1B5C28',
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  headerSub: { color: '#a5d6a7', fontSize: 12, marginTop: 2, marginBottom: 12 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  progressTrack: { flex: 1, height: 6, backgroundColor: '#ffffff30', borderRadius: 3 },
  progressFill: { height: 6, backgroundColor: '#fff', borderRadius: 3 },
  progressLabel: { color: '#a5d6a7', fontSize: 11, fontWeight: '700', minWidth: 72 },

  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#2d7a3a', borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 8, marginTop: 12,
  },
  searchIcon: { fontSize: 14 },
  searchInput: { flex: 1, color: '#fff', fontSize: 14, fontWeight: '500' },
  searchClear: { color: '#a5d6a7', fontSize: 14, fontWeight: '700', paddingLeft: 4 },

  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 14,
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
  },
  cardDone: { opacity: 0.7 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 8 },
  custName: { fontSize: 14, fontWeight: '800', color: '#111827' },
  custId: { fontSize: 11, color: '#9CA3AF', marginTop: 2, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  doneBadge: { backgroundColor: '#D1FAE5', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10 },
  doneBadgeText: { color: '#065F46', fontSize: 11, fontWeight: '700' },
  pendingBadge: { backgroundColor: '#FEF3C7', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10 },
  pendingBadgeText: { color: '#92400E', fontSize: 11, fontWeight: '700' },
  productRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  productText: { fontSize: 12, color: '#6B7280', flex: 1 },
  amountText: { fontSize: 13, fontWeight: '800', color: '#1D4ED8' },
  payRow: { backgroundColor: '#F0FDF4', borderRadius: 8, padding: 7, marginBottom: 4 },
  payText: { fontSize: 11, color: '#15803D', fontWeight: '600' },
  deliverBtn: {
    backgroundColor: '#1B5C28', borderRadius: 10,
    paddingVertical: 10, alignItems: 'center', marginTop: 6,
  },
  deliverBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  empty: { textAlign: 'center', color: '#9CA3AF', paddingTop: 60, fontSize: 14 },
})

// ─────────────────────────────────────────────────────────────────────────────
// Styles — delivery form modal
// ─────────────────────────────────────────────────────────────────────────────
const f = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#00000070', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    padding: 20, paddingBottom: 40, maxHeight: '95%',
  },

  // Summary header
  summaryHeader: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    marginBottom: 14,
  },
  custName: { fontSize: 17, fontWeight: '800', color: '#111827' },
  custId: { fontSize: 11, color: '#9CA3AF', marginTop: 2 },
  custPhone: { fontSize: 12, color: '#1B5C28', fontWeight: '600', marginTop: 2 },
  amountBadge: {
    backgroundColor: '#e8f5e9', borderRadius: 14, paddingHorizontal: 14,
    paddingVertical: 8, alignItems: 'center', minWidth: 90,
  },
  amountBadgeLabel: { fontSize: 10, color: '#6B7280', fontWeight: '600', textTransform: 'uppercase' },
  amountBadgeValue: { fontSize: 18, fontWeight: '900', color: '#1D4ED8', marginTop: 2 },

  // Info card
  infoCard: {
    backgroundColor: '#F9FAFB', borderRadius: 14, borderWidth: 1,
    borderColor: '#E5E7EB', marginBottom: 18, overflow: 'hidden',
  },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10 },
  infoLabel: { fontSize: 12, color: '#9CA3AF', fontWeight: '600' },
  infoValue: { fontSize: 12, color: '#111827', fontWeight: '600', textAlign: 'right', flex: 1, marginLeft: 8 },
  amountHighlight: { fontSize: 14, fontWeight: '800', color: '#1D4ED8' },
  divider: { height: 1, backgroundColor: '#E5E7EB', marginHorizontal: 14 },

  sectionLabel: {
    fontSize: 11, fontWeight: '700', color: '#9CA3AF',
    textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8,
  },

  // OTP
  otpInput: {
    borderWidth: 2, borderColor: '#1B5C28', borderRadius: 14,
    paddingVertical: 16, textAlign: 'center', fontSize: 34, fontWeight: '900',
    letterSpacing: 12, color: '#1B5C28', backgroundColor: '#e8f5e9', marginBottom: 4,
  },
  otpHint: { fontSize: 11, color: '#9CA3AF', marginBottom: 4, textAlign: 'center' },

  // Payment
  methodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  methodBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10,
    borderWidth: 1.5, borderColor: '#E5E7EB', backgroundColor: '#F9FAFB',
  },
  methodIcon: { fontSize: 15 },
  methodLabel: { fontSize: 13, fontWeight: '700', color: '#374151' },
  txInput: {
    borderWidth: 1.5, borderColor: '#D1D5DB', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 13, fontSize: 14,
    color: '#111827', backgroundColor: '#F9FAFB',
  },

  // Buttons
  btnRow: { flexDirection: 'row', gap: 10 },
  backBtn: {
    flex: 1, paddingVertical: 13, borderRadius: 12,
    backgroundColor: '#F3F4F6', alignItems: 'center',
  },
  backBtnText: { color: '#6B7280', fontWeight: '700', fontSize: 14 },
  primaryBtn: {
    flex: 2, paddingVertical: 13, borderRadius: 12,
    backgroundColor: '#1B5C28', alignItems: 'center',
  },
  successBtn: { backgroundColor: '#059669' },
  primaryBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  disabled: { opacity: 0.4 },
})
