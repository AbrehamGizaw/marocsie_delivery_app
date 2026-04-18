import { NavigationContainer } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { Text, View, ActivityIndicator, StyleSheet } from 'react-native'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'

import { AuthProvider, useAuth } from './src/context/AuthContext'
import { LanguageProvider, useLanguage } from './src/i18n/LanguageContext'
import LoginScreen from './src/screens/LoginScreen'
import DeliveryHomeScreen from './src/screens/delivery/DeliveryHomeScreen'
import BatchDetailScreen from './src/screens/delivery/BatchDetailScreen'
import AllocBatchListScreen from './src/screens/delivery/AllocBatchListScreen'
import AllocBatchDetailScreen from './src/screens/delivery/AllocBatchDetailScreen'
import DeliveryProfileScreen from './src/screens/delivery/DeliveryProfileScreen'
import CustomersScreen from './src/screens/delivery/CustomersScreen'
import CustomerDetailScreen from './src/screens/delivery/CustomerDetailScreen'
import StoreScreen from './src/screens/org/StoreScreen'
import OrdersScreen from './src/screens/org/OrdersScreen'
import ProfileScreen from './src/screens/org/ProfileScreen'

const Stack = createNativeStackNavigator()
const Tab = createBottomTabNavigator()

const TAB_ICONS: Record<string, string> = {
  Store: '🏪', Orders: '📋', Profile: '👤', Deliveries: '📦', Customers: '👥',
}

function TabIcon({ name, focused }: { name: string; focused: boolean }) {
  return (
    <Text style={{ fontSize: focused ? 22 : 18, opacity: focused ? 1 : 0.5 }}>
      {TAB_ICONS[name] ?? '●'}
    </Text>
  )
}

function OrgTabs() {
  const insets = useSafeAreaInsets()
  const { tr } = useLanguage()
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused }) => <TabIcon name={route.name} focused={focused} />,
        tabBarActiveTintColor: '#1B5C28',
        tabBarInactiveTintColor: '#9CA3AF',
        tabBarStyle: { height: 56 + insets.bottom, paddingBottom: insets.bottom + 6, borderTopColor: '#F3F4F6' },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      })}
    >
      <Tab.Screen name="Store"   component={StoreScreen}   options={{ tabBarLabel: tr('store')   }} />
      <Tab.Screen name="Orders"  component={OrdersScreen}  options={{ tabBarLabel: tr('orders')  }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ tabBarLabel: tr('profile') }} />
    </Tab.Navigator>
  )
}

function DeliveryStack() {
  const { tr } = useLanguage()
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="BatchList" component={DeliveryHomeScreen} />
      <Stack.Screen
        name="BatchDetail"
        component={BatchDetailScreen}
        options={{ headerShown: true, title: tr('deliverToCustomers'), headerBackTitle: tr('back') }}
      />
    </Stack.Navigator>
  )
}

function AllocBatchStack() {
  const { tr } = useLanguage()
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="AllocBatchList" component={AllocBatchListScreen} />
      <Stack.Screen
        name="AllocBatchDetail"
        component={AllocBatchDetailScreen}
        options={{ headerShown: true, title: tr('blockDelivery'), headerBackTitle: tr('back') }}
      />
    </Stack.Navigator>
  )
}

function CustomersStack() {
  const { tr } = useLanguage()
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="CustomersList" component={CustomersScreen} />
      <Stack.Screen
        name="CustomerDetail"
        component={CustomerDetailScreen}
        options={{ headerShown: true, title: tr('customerDetail'), headerBackTitle: tr('back') }}
      />
    </Stack.Navigator>
  )
}

function DeliveryTabs() {
  const insets = useSafeAreaInsets()
  const { tr } = useLanguage()
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused }) => <TabIcon name={route.name} focused={focused} />,
        tabBarActiveTintColor: '#1B5C28',
        tabBarInactiveTintColor: '#9CA3AF',
        tabBarStyle: { height: 56 + insets.bottom, paddingBottom: insets.bottom + 6, borderTopColor: '#F3F4F6' },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      })}
    >
      <Tab.Screen name="Deliveries" component={DeliveryStack}   options={{ tabBarLabel: tr('deliveries') }} />
      <Tab.Screen name="Customers"  component={CustomersStack}  options={{ tabBarLabel: tr('customers')  }} />
      <Tab.Screen name="Profile"    component={DeliveryProfileScreen} options={{ tabBarLabel: tr('profile') }} />
    </Tab.Navigator>
  )
}

function RootNavigator() {
  const { isLoading, isLoggedIn, role } = useAuth()
  const { tr } = useLanguage()

  if (isLoading) {
    return (
      <View style={s.splash}>
        <ActivityIndicator size="large" color="#fff" />
      </View>
    )
  }

  if (!isLoggedIn) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Login" component={LoginScreen} />
      </Stack.Navigator>
    )
  }

  if (role === 'delivery') return <DeliveryTabs />
  if (role === 'org_user') return <OrgTabs />

  return (
    <View style={s.fallback}>
      <Text style={s.fallbackText}>{tr('unsupportedRole')}</Text>
    </View>
  )
}

const s = StyleSheet.create({
  splash:       { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#1B5C28' },
  fallback:     { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  fallbackText: { color: '#6B7280', fontSize: 14, textAlign: 'center' },
})

export default function App() {
  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <AuthProvider>
          <NavigationContainer>
            <RootNavigator />
          </NavigationContainer>
        </AuthProvider>
      </LanguageProvider>
    </SafeAreaProvider>
  )
}
