import { useEffect, useState } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator, Modal, FlatList,
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import type { DeliveryStackParams } from '../../navigation/types'
import {
  createBatch, scheduleAllocations, assignOrgOrders,
  getDeliveryPersons, getWoredas, getBlocks,
  getPendingAllocations, getPendingOrgOrders,
} from '../../api/delivery'

type Nav = NativeStackNavigationProp<DeliveryStackParams>

// ── Simple picker modal ───────────────────────────────────────────────────────
function PickerModal({
  visible, title, items, onSelect, onClose, multi = false, selected = [],
}: {
  visible: boolean
  title: string
  items: { id: number | string; label: string; sub?: string }[]
  onSelect: (item: any) => void
  onClose: () => void
  multi?: boolean
  selected?: (number | string)[]
}) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={pm.overlay}>
        <View style={pm.box}>
          <View style={pm.header}>
            <Text style={pm.title}>{title}</Text>
            <TouchableOpacity onPress={onClose}><Text style={pm.close}>✕</Text></TouchableOpacity>
          </View>
          <FlatList
            data={items}
            keyExtractor={(i) => String(i.id)}
            renderItem={({ item }) => {
              const isSelected = selected.includes(item.id)
              return (
                <TouchableOpacity
                  style={[pm.item, isSelected && pm.itemSelected]}
                  onPress={() => onSelect(item)}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[pm.itemLabel, isSelected && pm.itemLabelSelected]}>{item.label}</Text>
                    {item.sub ? <Text style={pm.itemSub}>{item.sub}</Text> : null}
                  </View>
                  {multi && isSelected && <Text style={pm.check}>✓</Text>}
                </TouchableOpacity>
              )
            }}
            ListEmptyComponent={<Text style={pm.empty}>No items found</Text>}
          />
          {multi && (
            <TouchableOpacity style={pm.doneBtn} onPress={onClose}>
              <Text style={pm.doneBtnText}>Done ({selected.length} selected)</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  )
}

const pm = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#00000070', justifyContent: 'flex-end' },
  box: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '80%' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  title: { fontSize: 16, fontWeight: '700', color: '#111827' },
  close: { fontSize: 18, color: '#9CA3AF', paddingLeft: 16 },
  item: { paddingHorizontal: 20, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#F9FAFB' },
  itemSelected: { backgroundColor: '#e8f5e9' },
  itemLabel: { fontSize: 14, color: '#374151', fontWeight: '500' },
  itemLabelSelected: { color: '#1B5C28', fontWeight: '700' },
  itemSub: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
  check: { color: '#1B5C28', fontSize: 16, fontWeight: '700' },
  empty: { textAlign: 'center', color: '#9CA3AF', padding: 24 },
  doneBtn: { margin: 16, backgroundColor: '#1B5C28', borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  doneBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
})

// ── Selector button ────────────────────────────────────────────────────────────
function SelectorBtn({ label, placeholder, onPress }: { label: string; placeholder: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={s.selectorBtn} onPress={onPress}>
      <Text style={label ? s.selectorValue : s.selectorPlaceholder} numberOfLines={1}>
        {label || placeholder}
      </Text>
      <Text style={s.chevron}>›</Text>
    </TouchableOpacity>
  )
}

// ── Main screen ────────────────────────────────────────────────────────────────
export default function CreateDeliveryScreen() {
  const nav = useNavigation<Nav>()

  // form state
  const [deliveryType, setDeliveryType] = useState<'allocated' | 'org_orders'>('allocated')
  const [woreda, setWoreda] = useState<{ id: number; name: string } | null>(null)
  const [selectedBlocks, setSelectedBlocks] = useState<{ id: number; name: string }[]>([])
  const [selectedAllocations, setSelectedAllocations] = useState<{ id: number; label: string }[]>([])
  const [selectedOrgOrders, setSelectedOrgOrders] = useState<{ id: number; label: string }[]>([])
  const [deliveryPerson, setDeliveryPerson] = useState<{ id: number; name: string } | null>(null)
  const [vehicle, setVehicle] = useState('')
  const [scheduledDate, setScheduledDate] = useState('')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // picker data
  const [woredas, setWoredas] = useState<any[]>([])
  const [blocks, setBlocks] = useState<any[]>([])
  const [allocations, setAllocations] = useState<any[]>([])
  const [orgOrders, setOrgOrders] = useState<any[]>([])
  const [deliveryPersons, setDeliveryPersons] = useState<any[]>([])

  // picker visibility
  const [showWoreda, setShowWoreda] = useState(false)
  const [showBlocks, setShowBlocks] = useState(false)
  const [showAllocations, setShowAllocations] = useState(false)
  const [showOrgOrders, setShowOrgOrders] = useState(false)
  const [showPerson, setShowPerson] = useState(false)

  // loading states
  const [loadingBlocks, setLoadingBlocks] = useState(false)
  const [loadingAllocs, setLoadingAllocs] = useState(false)

  useEffect(() => {
    getWoredas().then(r => setWoredas(r.data?.results ?? r.data ?? [])).catch(() => {})
    getDeliveryPersons().then(r => setDeliveryPersons(r.data?.results ?? r.data ?? [])).catch(() => {})
    getPendingOrgOrders().then(r => setOrgOrders(r.data?.results ?? r.data ?? [])).catch(() => {})
  }, [])

  useEffect(() => {
    if (!woreda) return
    setLoadingBlocks(true)
    setSelectedBlocks([])
    setSelectedAllocations([])
    getBlocks(woreda.id)
      .then(r => setBlocks(r.data?.results ?? r.data ?? []))
      .catch(() => {})
      .finally(() => setLoadingBlocks(false))
  }, [woreda])

  function toggleBlock(block: { id: number; name: string }) {
    setSelectedBlocks(prev =>
      prev.find(b => b.id === block.id) ? prev.filter(b => b.id !== block.id) : [...prev, block]
    )
  }

  async function loadAllocations() {
    if (selectedBlocks.length === 0) {
      Alert.alert('Select blocks first', 'Choose at least one block to load allocations.')
      return
    }
    setLoadingAllocs(true)
    setShowAllocations(true)
    try {
      const res = await getPendingAllocations()
      const all = res.data?.results ?? res.data ?? []
      setAllocations(all)
    } catch {
      Alert.alert('Error', 'Failed to load allocations.')
    } finally {
      setLoadingAllocs(false)
    }
  }

  function toggleAllocation(item: { id: number; label: string }) {
    setSelectedAllocations(prev =>
      prev.find(a => a.id === item.id) ? prev.filter(a => a.id !== item.id) : [...prev, item]
    )
  }

  function toggleOrgOrder(item: { id: number; label: string }) {
    setSelectedOrgOrders(prev =>
      prev.find(o => o.id === item.id) ? prev.filter(o => o.id !== item.id) : [...prev, item]
    )
  }

  async function handleSubmit() {
    if (!scheduledDate.match(/^\d{4}-\d{2}-\d{2}$/)) {
      Alert.alert('Invalid Date', 'Enter date as YYYY-MM-DD (e.g. 2026-04-10)')
      return
    }
    if (deliveryType === 'allocated' && !woreda) {
      Alert.alert('Required', 'Please select a woreda.')
      return
    }
    if (!deliveryPerson) {
      Alert.alert('Required', 'Please assign a delivery person.')
      return
    }

    const notesCombined = [vehicle ? `Vehicle: ${vehicle}` : '', notes].filter(Boolean).join('\n')

    setSubmitting(true)
    try {
      const batchRes = await createBatch({
        delivery_type: deliveryType,
        woreda: woreda?.id,
        blocks: selectedBlocks.map(b => b.id),
        delivery_person: deliveryPerson.id,
        scheduled_date: scheduledDate,
        notes: notesCombined,
      })
      const batchId = batchRes.data.id

      // Link allocations or org orders
      if (deliveryType === 'allocated' && selectedAllocations.length > 0) {
        await scheduleAllocations(batchId, selectedAllocations.map(a => a.id))
      }
      if (deliveryType === 'org_orders' && selectedOrgOrders.length > 0) {
        await assignOrgOrders(batchId, selectedOrgOrders.map(o => o.id))
      }

      Alert.alert('✓ Created', `Delivery batch #${batchId} scheduled for ${scheduledDate}.`, [
        { text: 'OK', onPress: () => nav.goBack() },
      ])
    } catch (err: any) {
      const d = err?.response?.data
      Alert.alert('Failed', typeof d === 'object' ? JSON.stringify(d) : d ?? 'Could not create batch.')
    } finally {
      setSubmitting(false)
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────────
  const woredaItems = woredas.map(w => ({ id: w.id, label: w.name }))
  const blockItems = blocks.map(b => ({ id: b.id, label: b.name, sub: `Ketena: ${b.ketena_name ?? ''}` }))
  const personItems = deliveryPersons.map(u => ({
    id: u.id,
    label: `${u.first_name} ${u.last_name}`.trim() || u.username,
    sub: u.phone ?? '',
  }))
  const allocItems = allocations.map((a: any) => ({
    id: a.id,
    label: a.customer_name ?? `Alloc #${a.id}`,
    sub: `${a.product_name} · ${a.quantity} units`,
  }))
  const orgOrderItems = orgOrders.map((o: any) => ({
    id: o.id,
    label: o.org_name ?? `Order #${o.id}`,
    sub: `${o.product_name} · ${o.quantity} ${o.unit_abbreviation}`,
  }))

  return (
    <View style={s.root}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => nav.goBack()} style={s.backBtn}>
          <Text style={s.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={s.headerTitle}>New Delivery</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">

        {/* Delivery Type */}
        <Text style={s.sectionLabel}>Delivery Type</Text>
        <View style={s.typeRow}>
          <TouchableOpacity
            style={[s.typeBtn, deliveryType === 'allocated' && s.typeBtnActive]}
            onPress={() => setDeliveryType('allocated')}
          >
            <Text style={[s.typeBtnText, deliveryType === 'allocated' && s.typeBtnTextActive]}>
              📦 Allocated
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.typeBtn, deliveryType === 'org_orders' && s.typeBtnActive]}
            onPress={() => setDeliveryType('org_orders')}
          >
            <Text style={[s.typeBtnText, deliveryType === 'org_orders' && s.typeBtnTextActive]}>
              🏢 Org Orders
            </Text>
          </TouchableOpacity>
        </View>

        {/* Allocated: Woreda + Blocks + Allocations */}
        {deliveryType === 'allocated' && (
          <>
            <Text style={s.sectionLabel}>Woreda</Text>
            <SelectorBtn
              label={woreda?.name ?? ''}
              placeholder="Select woreda..."
              onPress={() => setShowWoreda(true)}
            />

            {woreda && (
              <>
                <Text style={s.sectionLabel}>
                  Blocks {loadingBlocks ? '(loading...)' : `(${selectedBlocks.length} selected)`}
                </Text>
                <SelectorBtn
                  label={selectedBlocks.map(b => b.name).join(', ')}
                  placeholder="Select blocks..."
                  onPress={() => setShowBlocks(true)}
                />

                {selectedBlocks.length > 0 && (
                  <>
                    <Text style={s.sectionLabel}>
                      Allocations ({selectedAllocations.length} selected)
                    </Text>
                    <SelectorBtn
                      label={selectedAllocations.length > 0
                        ? `${selectedAllocations.length} allocation(s) selected`
                        : ''}
                      placeholder="Select allocations to schedule..."
                      onPress={loadAllocations}
                    />
                  </>
                )}
              </>
            )}
          </>
        )}

        {/* Org Orders */}
        {deliveryType === 'org_orders' && (
          <>
            <Text style={s.sectionLabel}>
              Org Orders ({selectedOrgOrders.length} selected)
            </Text>
            <SelectorBtn
              label={selectedOrgOrders.length > 0
                ? `${selectedOrgOrders.length} order(s) selected`
                : ''}
              placeholder="Select confirmed org orders..."
              onPress={() => setShowOrgOrders(true)}
            />
          </>
        )}

        {/* Delivery Person */}
        <Text style={s.sectionLabel}>Delivery Person</Text>
        <SelectorBtn
          label={deliveryPerson?.name ?? ''}
          placeholder="Assign delivery person..."
          onPress={() => setShowPerson(true)}
        />

        {/* Vehicle */}
        <Text style={s.sectionLabel}>Vehicle / Car</Text>
        <TextInput
          style={s.input}
          placeholder="e.g. Toyota Hilux — Plate AA-12345"
          placeholderTextColor="#9CA3AF"
          value={vehicle}
          onChangeText={setVehicle}
        />

        {/* Scheduled Date */}
        <Text style={s.sectionLabel}>Scheduled Date *</Text>
        <TextInput
          style={s.input}
          placeholder="YYYY-MM-DD  e.g. 2026-04-10"
          placeholderTextColor="#9CA3AF"
          value={scheduledDate}
          onChangeText={setScheduledDate}
          keyboardType="numeric"
        />

        {/* Notes */}
        <Text style={s.sectionLabel}>Notes (optional)</Text>
        <TextInput
          style={[s.input, { height: 70, textAlignVertical: 'top' }]}
          placeholder="Any extra instructions..."
          placeholderTextColor="#9CA3AF"
          value={notes}
          onChangeText={setNotes}
          multiline
        />

        {/* Summary */}
        <View style={s.summary}>
          <Text style={s.summaryTitle}>Summary</Text>
          <Text style={s.summaryRow}>Type: {deliveryType === 'allocated' ? 'Individual Allocations' : 'Org Orders'}</Text>
          {woreda && <Text style={s.summaryRow}>Woreda: {woreda.name}</Text>}
          {selectedBlocks.length > 0 && (
            <Text style={s.summaryRow}>Blocks: {selectedBlocks.map(b => b.name).join(', ')}</Text>
          )}
          {selectedAllocations.length > 0 && (
            <Text style={s.summaryRow}>Allocations: {selectedAllocations.length}</Text>
          )}
          {selectedOrgOrders.length > 0 && (
            <Text style={s.summaryRow}>Org Orders: {selectedOrgOrders.length}</Text>
          )}
          {deliveryPerson && <Text style={s.summaryRow}>Person: {deliveryPerson.name}</Text>}
          {vehicle && <Text style={s.summaryRow}>Vehicle: {vehicle}</Text>}
          {scheduledDate && <Text style={s.summaryRow}>Date: {scheduledDate}</Text>}
        </View>

        <TouchableOpacity
          style={[s.submitBtn, submitting && { opacity: 0.6 }]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting
            ? <ActivityIndicator color="#fff" />
            : <Text style={s.submitBtnText}>Create Delivery Batch</Text>}
        </TouchableOpacity>
      </ScrollView>

      {/* ── Pickers ── */}
      <PickerModal
        visible={showWoreda}
        title="Select Woreda"
        items={woredaItems}
        onSelect={(item) => { setWoreda({ id: item.id as number, name: item.label }); setShowWoreda(false) }}
        onClose={() => setShowWoreda(false)}
      />
      <PickerModal
        visible={showBlocks}
        title="Select Blocks"
        items={blockItems}
        multi
        selected={selectedBlocks.map(b => b.id)}
        onSelect={(item) => toggleBlock({ id: item.id as number, name: item.label })}
        onClose={() => setShowBlocks(false)}
      />
      <PickerModal
        visible={showAllocations}
        title="Select Allocations"
        items={loadingAllocs ? [] : allocItems}
        multi
        selected={selectedAllocations.map(a => a.id)}
        onSelect={(item) => toggleAllocation({ id: item.id as number, label: item.label })}
        onClose={() => setShowAllocations(false)}
      />
      <PickerModal
        visible={showOrgOrders}
        title="Select Org Orders"
        items={orgOrderItems}
        multi
        selected={selectedOrgOrders.map(o => o.id)}
        onSelect={(item) => toggleOrgOrder({ id: item.id as number, label: item.label })}
        onClose={() => setShowOrgOrders(false)}
      />
      <PickerModal
        visible={showPerson}
        title="Select Delivery Person"
        items={personItems}
        onSelect={(item) => { setDeliveryPerson({ id: item.id as number, name: item.label }); setShowPerson(false) }}
        onClose={() => setShowPerson(false)}
      />
    </View>
  )
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F9FAFB' },
  header: {
    backgroundColor: '#1B5C28',
    paddingTop: 56,
    paddingBottom: 16,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: { paddingVertical: 4, paddingHorizontal: 8 },
  backText: { color: '#a5d6a7', fontSize: 16, fontWeight: '600' },
  headerTitle: { color: '#fff', fontSize: 17, fontWeight: '700' },
  body: { padding: 20, paddingBottom: 40 },
  sectionLabel: { fontSize: 12, fontWeight: '700', color: '#6B7280', marginBottom: 6, marginTop: 16, textTransform: 'uppercase', letterSpacing: 0.5 },
  typeRow: { flexDirection: 'row', gap: 10 },
  typeBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1.5, borderColor: '#E5E7EB', alignItems: 'center', backgroundColor: '#fff' },
  typeBtnActive: { borderColor: '#1B5C28', backgroundColor: '#e8f5e9' },
  typeBtnText: { fontSize: 13, fontWeight: '600', color: '#6B7280' },
  typeBtnTextActive: { color: '#1B5C28' },
  selectorBtn: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#fff', borderWidth: 1, borderColor: '#E5E7EB',
    borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12,
  },
  selectorValue: { flex: 1, fontSize: 14, color: '#111827', fontWeight: '500' },
  selectorPlaceholder: { flex: 1, fontSize: 14, color: '#9CA3AF' },
  chevron: { fontSize: 20, color: '#9CA3AF' },
  input: {
    backgroundColor: '#fff', borderWidth: 1, borderColor: '#E5E7EB',
    borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 14, color: '#111827',
  },
  summary: {
    marginTop: 20, backgroundColor: '#F0FDF4', borderRadius: 10,
    padding: 14, borderWidth: 1, borderColor: '#D1FAE5',
  },
  summaryTitle: { fontSize: 13, fontWeight: '700', color: '#065F46', marginBottom: 6 },
  summaryRow: { fontSize: 13, color: '#374151', marginBottom: 3 },
  submitBtn: {
    marginTop: 20, backgroundColor: '#1B5C28', borderRadius: 12,
    paddingVertical: 15, alignItems: 'center',
  },
  submitBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
})
