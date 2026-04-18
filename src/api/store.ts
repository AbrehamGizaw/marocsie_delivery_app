import api from './axios'

export const getStoreInventory = () =>
  api.get('/store/')

export const getOrgStock = () =>
  api.get('/org-stock/')

export const getMyOrders = () =>
  api.get('/org-orders/')

export const createOrder = (data: {
  org_stock: number
  quantity: number
  notes?: string
}) => api.post('/org-orders/', data)

export const getNotifications = () =>
  api.get('/notifications/')

export const markAllNotificationsRead = () =>
  api.post('/notifications/mark-all-read/')
