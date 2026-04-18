import api from './axios'

// ── Individual Customers ──────────────────────────────────────────────────────

export const getMyCustomers = (search = '') =>
  api.get('/customers/individual/', { params: search ? { search } : {} })

export const searchCustomers = (search: string) =>
  api.get('/customers/individual/', { params: { search } })

export const getCustomerById = (id: number) =>
  api.get(`/customers/individual/${id}/`)

const multipart = { headers: { 'Content-Type': 'multipart/form-data' } }

export const createCustomer = (data: FormData | object) =>
  data instanceof FormData
    ? api.post('/customers/individual/', data, multipart)
    : api.post('/customers/individual/', data)

export const updateCustomer = (id: number, data: FormData | object) =>
  data instanceof FormData
    ? api.patch(`/customers/individual/${id}/`, data, multipart)
    : api.patch(`/customers/individual/${id}/`, data)

// ── Organization Customers ────────────────────────────────────────────────────

export const getMyOrgCustomers = (search = '') =>
  api.get('/customers/organization/', { params: search ? { search } : {} })

export const searchOrgCustomers = (search: string) =>
  api.get('/customers/organization/', { params: { search } })

export const getOrgCustomerById = (id: number) =>
  api.get(`/customers/organization/${id}/`)

export const createOrgCustomer = (data: FormData | object) =>
  data instanceof FormData
    ? api.post('/customers/organization/', data, multipart)
    : api.post('/customers/organization/', data)

export const updateOrgCustomer = (id: number, data: FormData | object) =>
  data instanceof FormData
    ? api.patch(`/customers/organization/${id}/`, data, multipart)
    : api.patch(`/customers/organization/${id}/`, data)

// ── Locations ─────────────────────────────────────────────────────────────────

export const getCities = () => api.get('/cities/')
export const getSubcities = (cityId: number) =>
  api.get('/subcities/', { params: { city: cityId } })
export const getWoredas = (subcityId: number) =>
  api.get('/woredas/', { params: { subcity: subcityId } })
export const getKetenas = (woredaId: number) =>
  api.get('/ketenas/', { params: { woreda: woredaId } })
export const getBlocksByKetena = (ketenaId: number) =>
  api.get('/blocks/', { params: { ketena: ketenaId } })
