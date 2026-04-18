import api from './axios'

// ── Delivery Batches ──────────────────────────────────────────────────────────

export const getMyBatches = () =>
  api.get('/delivery-batches/', { params: { status__in: 'pending,in_progress' } })

export const getUnscheduledItems = () =>
  api.get('/delivery-batches/unscheduled-items/')

export const getAllBatches = (params?: object) =>
  api.get('/delivery-batches/', { params })

export const getBatch = (id: number) =>
  api.get(`/delivery-batches/${id}/`)

export const createBatch = (data: {
  delivery_type: 'allocated' | 'org_orders'
  woreda?: number
  blocks?: number[]
  delivery_person?: number
  scheduled_date: string
  product?: number
  notes?: string
}) => api.post('/delivery-batches/', data)

export const updateBatch = (id: number, data: object) =>
  api.patch(`/delivery-batches/${id}/`, data)

export const scheduleAllocations = (batchId: number, allocation_ids: number[]) =>
  api.post(`/delivery-batches/${batchId}/schedule-allocations/`, { allocation_ids })

export const assignOrgOrders = (batchId: number, order_ids: number[]) =>
  api.post(`/delivery-batches/${batchId}/assign-org-orders/`, { order_ids })

export const verifyDispatch = (batchId: number, otp: string) =>
  api.post(`/delivery-batches/${batchId}/verify-dispatch/`, { otp })

export const completeDeliveryBatch = (batchId: number) =>
  api.post(`/delivery-batches/${batchId}/complete/`)

export const notifyDelay = (batchId: number, message?: string) =>
  api.post(`/delivery-batches/${batchId}/notify-delay/`, message ? { message } : {})

// ── Customer Allocations ──────────────────────────────────────────────────────

export const getBatchCustomers = (batchId: number) =>
  api.get('/customer-allocations/', { params: { delivery_batch: batchId } })

export const getPendingAllocations = (params?: object) =>
  api.get('/customer-allocations/', { params: { status: 'pending', ...params } })

export const verifyReceipt = (allocId: number, otp: string) =>
  api.post(`/customer-allocations/${allocId}/verify-receipt/`, { otp })

export const markDelivered = (allocId: number, data?: { payment_method?: string; transaction_ref?: string }) =>
  api.post(`/customer-allocations/${allocId}/mark-delivered/`, data ?? {})

// ── Supporting lookups ────────────────────────────────────────────────────────

export const getDeliveryPersons = () =>
  api.get('/users/', { params: { role: 'delivery' } })

export const getWoredas = (params?: object) =>
  api.get('/woredas/', { params })

export const getBlocks = (woredaId: number) =>
  api.get('/blocks/', { params: { woreda: woredaId } })

export const getPendingOrgOrders = () =>
  api.get('/org-orders/', { params: { status: 'confirmed' } })

// ── AllocationBatch (block-level direct delivery) ─────────────────────────────

export const getMyAllocBatches = () =>
  api.get('/allocation-batches/', { params: { level: 'block' } })

export const getAllocBatch = (id: number) =>
  api.get(`/allocation-batches/${id}/`)

export const confirmAllocDispatch = (batchId: number, otp: string) =>
  api.post(`/allocation-batches/${batchId}/confirm-dispatch/`, { otp })

export const getBlockCustomers = (batchId: number) =>
  api.get(`/allocation-batches/${batchId}/block-customers/`)

export const resendCustomerOtp = (batchId: number, customerId: number) =>
  api.post(`/allocation-batches/${batchId}/resend-otp/`, {
    customer_type: 'individual',
    customer_id: customerId,
  })

export const deliverBlockCustomer = (batchId: number, data: {
  customer_type: 'individual' | 'org'
  customer_id: number
  payment_method: string
  otp?: string
  transaction_ref?: string
}) => api.post(`/allocation-batches/${batchId}/deliver-customer/`, data)
