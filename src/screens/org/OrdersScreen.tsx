import { useEffect, useState } from 'react'
import {
  View, Text, FlatList, StyleSheet,
  ActivityIndicator, RefreshControl,
} from 'react-native'
import { getMyOrders } from '../../api/store'

const STATUS_COLOR: Record<string, { bg: string; text: string }> = {
  pending:   { bg: '#FEF3C7', text: '#92400E' },
  confirmed: { bg: '#DBEAFE', text: '#1D4ED8' },
  paid:      { bg: '#D1FAE5', text: '#065F46' },
  delivered: { bg: '#F0FDF4', text: '#16A34A' },
  cancelled: { bg: '#F3F4F6', text: '#6B7280' },
}

export default function OrdersScreen() {
  const [orders, setOrders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  async function load() {
    try {
      const res = await getMyOrders()
      setOrders(res.data?.results ?? res.data ?? [])
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => { load() }, [])

  function renderOrder({ item }: { item: any }) {
    const color = STATUS_COLOR[item.status] ?? STATUS_COLOR.pending
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.productName}>{item.product_name}</Text>
          <View style={[styles.badge, { backgroundColor: color.bg }]}>
            <Text style={[styles.badgeText, { color: color.text }]}>{item.status}</Text>
          </View>
        </View>
        <Text style={styles.qty}>
          {parseFloat(item.quantity).toLocaleString()} {item.unit_abbreviation}
          {' · '}
          <Text style={styles.price}>{parseFloat(item.total_price).toLocaleString()} ETB</Text>
        </Text>
        <Text style={styles.date}>
          Ordered: {new Date(item.created_at).toLocaleDateString()}
        </Text>
        <View style={styles.payRow}>
          <Text style={styles.payLabel}>Payment:</Text>
          <View style={[
            styles.payBadge,
            { backgroundColor: item.payment_status === 'paid' ? '#D1FAE5' : '#FEF3C7' }
          ]}>
            <Text style={[
              styles.payText,
              { color: item.payment_status === 'paid' ? '#065F46' : '#92400E' }
            ]}>
              {item.payment_status}
            </Text>
          </View>
        </View>
        {item.notes ? <Text style={styles.notes}>{item.notes}</Text> : null}
      </View>
    )
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>My Orders</Text>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#1B5C28" /></View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(o) => String(o.id)}
          renderItem={renderOrder}
          contentContainerStyle={{ padding: 16, gap: 10 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load() }} />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>📋</Text>
              <Text style={styles.emptyText}>No orders yet. Go to Store to place one.</Text>
            </View>
          }
        />
      )}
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
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  productName: { fontSize: 15, fontWeight: '700', color: '#111827' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeText: { fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },
  qty: { fontSize: 13, color: '#6B7280', marginBottom: 4 },
  price: { fontWeight: '700', color: '#374151' },
  date: { fontSize: 12, color: '#9CA3AF', marginBottom: 6 },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  payLabel: { fontSize: 12, color: '#6B7280' },
  payBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  payText: { fontSize: 11, fontWeight: '600' },
  notes: { fontSize: 12, color: '#9CA3AF', marginTop: 6, fontStyle: 'italic' },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { color: '#9CA3AF', fontSize: 14, textAlign: 'center' },
})
