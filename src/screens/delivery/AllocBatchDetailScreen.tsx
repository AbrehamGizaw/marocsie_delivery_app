import { useState, useEffect, useCallback } from 'react'
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, RefreshControl, TextInput,
  Modal, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native'
import { useRoute } from '@react-navigation/native'
import type { RouteProp } from '@react-navigation/native'
import type { AllocBatchStackParams } from '../../navigation/types'
import { getBlockCustomers, deliverBlockCustomer, resendCustomerOtp } from '../../api/delivery'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

type Route = RouteProp<AllocBatchStackParams, 'AllocBatchDetail'>

const PAYMENT_METHODS = [
  { value: 'cash',     label: 'Cash',     color: '#10B981', icon: '💵' },
  { value: 'cbe',      label: 'CBE',      color: '#3B82F6', icon: '🏦' },
  { value: 'telebirr', label: 'Telebirr', color: '#8B5CF6', icon: '📱' },
  { value: 'waived',   label: 'Waived',   color: '#6B7280', icon: '✓' },
]

// ─────────────────────────────────────────────────────────────────────────────
// Delivery form modal — single form: customer info + OTP + payment
// ─────────────────────────────────────────────────────────────────────────────
function DeliveryFormModal({ batchId, customer, onClose, onDone }: {
  batchId: number
  customer: any
  onClose: () => void
  onDone: () => void
}) {
  const [otpInput, setOtpInput]       = useState('')
  const [pm, setPm]                   = useState('cash')
  const [txRef, setTxRef]             = useState('')
  const [submitting, setSubmitting]   = useState(false)
  const [resending, setResending]     = useState(false)

  const needsTxRef = ['cbe', 'telebirr'].includes(pm)

  const totalAmount = (customer.products ?? []).reduce((sum: number, p: any) =>
    sum + parseFloat(p.qty ?? 0) * parseFloat(p.price_per_unit ?? 0), 0)

  async function handleResendOtp() {
    setResending(true)
    try {
      const res = await resendCustomerOtp(batchId, customer.id)
      const sent = res.data?.otp_sent
      const phone = res.data?.phone ?? ''
      Alert.alert(
        sent ? '✓ OTP Sent' : 'SMS Not Configured',
        sent
          ? `A new OTP has been sent to ${phone}. Ask the customer to check their phone.`
          : `SMS gateway not set up yet. Ask the customer for the OTP shown in their notification.`,
      )
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.detail ?? 'Failed to resend OTP.')
    } finally {
      setResending(false)
    }
  }

  async function handleConfirm() {
    if (needsTxRef && !txRef.trim()) {
      Alert.alert('Required', 'Enter the transaction reference for this payment.')
      return
    }
    setSubmitting(true)
    try {
      await deliverBlockCustomer(batchId, {
        customer_type: customer.type,
        customer_id: customer.id,
        payment_method: pm,
        otp: otpInput.length === 6 ? otpInput : undefined,
        transaction_ref: txRef.trim() || undefined,
      })
      Alert.alert('✓ Delivered', `Delivery recorded for ${customer.name}.`)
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

              {/* ── Customer summary (read-only) ── */}
              <View style={f.summaryHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={f.custName}>{customer.name}</Text>
                  {customer.customer_id
                    ? <Text style={f.custId}>ID: {customer.customer_id}</Text> : null}
                  {customer.phone
                    ? <Text style={f.custPhone}>📞 {customer.phone}</Text> : null}
                  {customer.family_size > 1
                    ? <Text style={f.custMeta}>Family of {customer.family_size}</Text> : null}
                </View>
                {totalAmount > 0 && (
                  <View style={f.amountBadge}>
                    <Text style={f.amountBadgeLabel}>Total</Text>
                    <Text style={f.amountBadgeValue}>{totalAmount.toLocaleString()} ETB</Text>
                  </View>
                )}
              </View>

              {/* ── Products ── */}
              <View style={f.infoCard}>
                {(customer.products ?? []).map((p: any, idx: number) => {
                  const lineAmt = parseFloat(p.qty ?? 0) * parseFloat(p.price_per_unit ?? 0)
                  return (
                    <View key={idx}>
                      {idx > 0 && <View style={f.divider} />}
                      <View style={f.productRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={f.productName}>{p.product_name}</Text>
                          <Text style={f.productQty}>
                            {parseFloat(p.qty).toLocaleString()} units
                            {parseFloat(p.price_per_unit ?? 0) > 0
                              ? `  ·  ${parseFloat(p.price_per_unit).toLocaleString()} ETB/unit` : ''}
                          </Text>
                        </View>
                        {lineAmt > 0 && (
                          <Text style={f.productAmount}>{lineAmt.toLocaleString()} ETB</Text>
                        )}
                      </View>
                    </View>
                  )
                })}
                {totalAmount > 0 && (
                  <>
                    <View style={f.divider} />
                    <View style={f.infoRow}>
                      <Text style={f.infoLabel}>Amount Due</Text>
                      <Text style={[f.infoValue, f.amountHighlight]}>{totalAmount.toLocaleString()} ETB</Text>
                    </View>
                  </>
                )}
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
              <View style={f.otpFooter}>
                <Text style={f.otpHint}>{otpInput.length}/6  ·  Optional if customer doesn't have it</Text>
                <TouchableOpacity
                  onPress={handleResendOtp}
                  disabled={resending}
                  style={f.resendBtn}
                >
                  {resending
                    ? <ActivityIndicator size="small" color="#1B5C28" />
                    : <Text style={f.resendBtnText}>📲 Resend OTP</Text>}
                </TouchableOpacity>
              </View>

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

              {/* ── Transaction reference (CBE / Telebirr only) ── */}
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
                  style={[f.primaryBtn, f.successBtn,
                    (submitting || (needsTxRef && !txRef.trim())) && f.disabled]}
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

  return (
    <View style={[s.card, isDelivered && s.cardDone]}>
      {/* Header */}
      <View style={s.cardTop}>
        <View style={{ flex: 1 }}>
          <Text style={s.custName}>{item.name}</Text>
          <Text style={s.custMeta}>
            {item.type === 'org' ? '🏢 Org' : `👤 ${item.family_size > 1 ? `Family of ${item.family_size}` : 'Individual'}`}
            {item.phone ? `  ·  ${item.phone}` : ''}
          </Text>
        </View>
        {isDelivered ? (
          <View style={s.doneBadge}>
            <Text style={s.doneBadgeText}>{item.otp ? '🔐 Verified' : '✓ Delivered'}</Text>
          </View>
        ) : (
          <View style={s.pendingBadge}>
            <Text style={s.pendingBadgeText}>Pending</Text>
          </View>
        )}
      </View>

      {/* Products */}
      {(item.products ?? []).map((p: any, i: number) => (
        <View key={i} style={s.productRow}>
          <Text style={s.productText}>📦 {p.product_name}</Text>
          <Text style={s.qtyText}>{parseFloat(p.qty).toLocaleString()} {p.unit ?? 'units'}</Text>
        </View>
      ))}

      {/* Delivered: payment info */}
      {isDelivered && item.payment_method && (
        <View style={s.payRow}>
          <Text style={s.payText}>
            💳 {item.payment_method.replace('_', ' ')}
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
export default function AllocBatchDetailScreen() {
  const { params } = useRoute<Route>()
  const { batchId, blockName, woredaName } = params
  const insets = useSafeAreaInsets()

  const [data, setData] = useState<{ customers: any[]; delivered_count: number; total_customers: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [activeCustomer, setActiveCustomer] = useState<any | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const load = useCallback(async () => {
    try {
      const res = await getBlockCustomers(batchId)
      setData(res.data)
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.detail ?? 'Failed to load customers.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [batchId])

  useEffect(() => { load() }, [load])

  const customers = data?.customers ?? []
  const delivered = data?.delivered_count ?? 0
  const total = data?.total_customers ?? customers.length
  const progress = total > 0 ? delivered / total : 0

  const q = searchQuery.trim().toLowerCase()
  const displayCustomers = q.length >= 2
    ? customers.filter(c =>
        (c.name ?? '').toLowerCase().includes(q) ||
        (c.phone ?? '').toLowerCase().includes(q)
      )
    : customers

  return (
    <View style={s.root}>
      {/* Header */}
      <View style={[s.header, { paddingTop: insets.top + 12 }]}>
        <Text style={s.headerTitle}>📍 {blockName}</Text>
        <Text style={s.headerSub}>{woredaName}</Text>

        {/* Progress bar */}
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
            placeholder="Search by name or phone…"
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
          keyExtractor={c => `${c.type}-${c.id}`}
          renderItem={({ item }) => (
            <CustomerCard
              item={item}
              onDeliver={() => setActiveCustomer(item)}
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
              {q.length >= 2 ? `No customers match "${searchQuery}".` : 'No customers found for this block.'}
            </Text>
          }
        />
      )}

      {activeCustomer && (
        <DeliveryFormModal
          batchId={batchId}
          customer={activeCustomer}
          onClose={() => setActiveCustomer(null)}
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
    paddingHorizontal: 20,
    paddingBottom: 20,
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
  cardDone: { opacity: 0.65 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 8 },
  custName: { fontSize: 14, fontWeight: '800', color: '#111827' },
  custMeta: { fontSize: 11, color: '#9CA3AF', marginTop: 2 },

  doneBadge: { backgroundColor: '#D1FAE5', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10 },
  doneBadgeText: { color: '#065F46', fontSize: 11, fontWeight: '700' },
  pendingBadge: { backgroundColor: '#FEF3C7', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10 },
  pendingBadgeText: { color: '#92400E', fontSize: 11, fontWeight: '700' },

  productRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  productText: { fontSize: 12, color: '#6B7280', flex: 1 },
  qtyText: { fontSize: 12, fontWeight: '700', color: '#1B5C28' },

  payRow: { backgroundColor: '#F0FDF4', borderRadius: 8, padding: 7, marginTop: 4 },
  payText: { fontSize: 11, color: '#15803D', fontWeight: '600' },

  deliverBtn: {
    backgroundColor: '#1B5C28', borderRadius: 10,
    paddingVertical: 10, alignItems: 'center', marginTop: 8,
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
    padding: 24, paddingBottom: 40,
    maxHeight: '95%',
  },

  // Customer summary header
  summaryHeader: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    backgroundColor: '#e8f5e9', borderRadius: 14, padding: 16, marginBottom: 14,
  },
  custName: { fontSize: 16, fontWeight: '800', color: '#111827', marginBottom: 2 },
  custId: { fontSize: 12, color: '#6B7280', marginBottom: 1 },
  custPhone: { fontSize: 13, color: '#1B5C28', fontWeight: '600', marginBottom: 1 },
  custMeta: { fontSize: 12, color: '#9CA3AF' },
  amountBadge: {
    backgroundColor: '#1B5C28', borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center',
  },
  amountBadgeLabel: { color: '#a5d6a7', fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  amountBadgeValue: { color: '#fff', fontSize: 16, fontWeight: '900', marginTop: 2 },

  sectionLabel: {
    fontSize: 11, fontWeight: '700', color: '#9CA3AF',
    textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10,
  },

  // Products info card
  infoCard: {
    backgroundColor: '#F9FAFB', borderRadius: 14, borderWidth: 1,
    borderColor: '#E5E7EB', marginBottom: 14, overflow: 'hidden',
  },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 11 },
  infoLabel: { fontSize: 12, color: '#9CA3AF', fontWeight: '600' },
  infoValue: { fontSize: 12, color: '#111827', fontWeight: '600', textAlign: 'right', flex: 1, marginLeft: 8 },
  amountHighlight: { color: '#1B5C28', fontSize: 14, fontWeight: '900' },
  divider: { height: 1, backgroundColor: '#E5E7EB', marginHorizontal: 14 },

  productRow: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 14, paddingVertical: 10 },
  productName: { fontSize: 13, fontWeight: '700', color: '#111827', marginBottom: 2 },
  productQty: { fontSize: 12, color: '#6B7280' },
  productAmount: { fontSize: 12, fontWeight: '700', color: '#1B5C28' },

  // OTP input
  otpInput: {
    borderWidth: 2, borderColor: '#1B5C28', borderRadius: 16,
    paddingVertical: 20, textAlign: 'center', fontSize: 38, fontWeight: '900',
    letterSpacing: 14, color: '#1B5C28', backgroundColor: '#e8f5e9',
    marginBottom: 6,
  },
  otpFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  otpHint: { fontSize: 12, color: '#9CA3AF' },
  resendBtn: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 8, borderWidth: 1, borderColor: '#1B5C28',
  },
  resendBtnText: { fontSize: 12, color: '#1B5C28', fontWeight: '700' },

  // Payment method grid
  methodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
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
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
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
