import { useEffect, useState } from 'react'
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, RefreshControl, Modal, TextInput,
} from 'react-native'
import { getOrgStock, createOrder } from '../../api/store'
import { useAuth } from '../../context/AuthContext'

export default function StoreScreen() {
  const { orgName } = useAuth()
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  // Order modal
  const [selectedItem, setSelectedItem] = useState<any | null>(null)
  const [orderQty, setOrderQty] = useState('')
  const [orderNotes, setOrderNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function load() {
    try {
      const res = await getOrgStock()
      const data = res.data?.results ?? res.data ?? []
      setItems(data.filter((i: any) => parseFloat(i.available_qty ?? i.remaining_qty) > 0))
    } catch {
      Alert.alert('Error', 'Failed to load store inventory.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => { load() }, [])

  async function handleOrder() {
    const qty = parseFloat(orderQty)
    if (!qty || qty <= 0) {
      Alert.alert('Invalid', 'Enter a valid quantity.')
      return
    }
    const available = parseFloat(selectedItem.available_qty ?? selectedItem.remaining_qty)
    if (qty > available) {
      Alert.alert('Exceeds stock', `Only ${available.toLocaleString()} available.`)
      return
    }

    setSubmitting(true)
    try {
      await createOrder({
        org_stock: selectedItem.id,
        quantity: qty,
        notes: orderNotes.trim() || undefined,
      })
      Alert.alert('✓ Order Placed', 'Your order has been submitted for approval.')
      setSelectedItem(null)
      setOrderQty('')
      setOrderNotes('')
    } catch (err: any) {
      const d = err?.response?.data
      Alert.alert('Failed', typeof d === 'string' ? d : JSON.stringify(d) ?? 'Order failed.')
    } finally {
      setSubmitting(false)
    }
  }

  function renderItem({ item }: { item: any }) {
    const price = item.selling_price
      ? parseFloat(item.selling_price).toLocaleString()
      : item.current_price?.price ? parseFloat(item.current_price.price).toLocaleString() : '—'
    const remaining = parseFloat(item.available_qty ?? item.remaining_qty).toLocaleString()

    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View>
            <Text style={styles.productName}>{item.product_name}</Text>
            <Text style={styles.productCode}>{item.product_code} · {item.unit_abbreviation}</Text>
          </View>
          <View style={styles.priceBox}>
            <Text style={styles.price}>{price} ETB</Text>
            <Text style={styles.perUnit}>per unit</Text>
          </View>
        </View>
        <View style={styles.availRow}>
          <Text style={styles.availLabel}>Available:</Text>
          <Text style={styles.availQty}>{remaining} {item.unit_abbreviation}</Text>
        </View>
        <TouchableOpacity
          style={styles.orderBtn}
          onPress={() => { setSelectedItem(item); setOrderQty(''); setOrderNotes('') }}
        >
          <Text style={styles.orderBtnText}>+ Place Order</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>Store</Text>
        <Text style={styles.orgName}>{orgName ?? ''}</Text>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#1B5C28" /></View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => String(i.id)}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load() }} />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>🏪</Text>
              <Text style={styles.emptyText}>No products available right now.</Text>
            </View>
          }
        />
      )}

      {/* Order Modal */}
      <Modal visible={!!selectedItem} animationType="slide" transparent>
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Order: {selectedItem?.product_name}</Text>
            <Text style={styles.modalSub}>
              Available: {selectedItem ? parseFloat(selectedItem.available_qty ?? selectedItem.remaining_qty).toLocaleString() : ''} {selectedItem?.unit_abbreviation}
            </Text>

            <Text style={styles.inputLabel}>Quantity *</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter quantity"
              placeholderTextColor="#9CA3AF"
              value={orderQty}
              onChangeText={setOrderQty}
              keyboardType="numeric"
            />

            <Text style={styles.inputLabel}>Notes (optional)</Text>
            <TextInput
              style={[styles.input, { height: 70, textAlignVertical: 'top' }]}
              placeholder="Any special instructions..."
              placeholderTextColor="#9CA3AF"
              value={orderNotes}
              onChangeText={setOrderNotes}
              multiline
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => setSelectedItem(null)}
              >
                <Text style={styles.cancelModalText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
                onPress={handleOrder}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>Submit Order</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F9FAFB' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    backgroundColor: '#1B5C28',
    paddingTop: 56,
    paddingBottom: 16,
    paddingHorizontal: 20,
  },
  title: { color: '#fff', fontSize: 20, fontWeight: '800' },
  orgName: { color: '#a5d6a7', fontSize: 13, marginTop: 2 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  productName: { fontSize: 15, fontWeight: '700', color: '#111827' },
  productCode: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
  priceBox: { alignItems: 'flex-end' },
  price: { fontSize: 16, fontWeight: '800', color: '#1B5C28' },
  perUnit: { fontSize: 11, color: '#9CA3AF' },
  availRow: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  availLabel: { fontSize: 12, color: '#6B7280' },
  availQty: { fontSize: 12, fontWeight: '700', color: '#374151' },
  orderBtn: { backgroundColor: '#1B5C28', borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  orderBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { color: '#9CA3AF', fontSize: 14 },
  overlay: { flex: 1, backgroundColor: '#00000060', justifyContent: 'flex-end' },
  modal: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#111827', marginBottom: 4 },
  modalSub: { fontSize: 13, color: '#6B7280', marginBottom: 20 },
  inputLabel: { fontSize: 12, fontWeight: '600', color: '#374151', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111827',
    backgroundColor: '#F9FAFB',
    marginBottom: 14,
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  cancelModalBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelModalText: { color: '#6B7280', fontWeight: '600' },
  submitBtn: { flex: 2, backgroundColor: '#1B5C28', borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  submitBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
})
