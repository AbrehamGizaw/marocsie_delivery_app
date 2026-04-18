export type DeliveryStackParams = {
  BatchList: undefined
  BatchDetail: { batchId: number; woreda: string; date: string }
}

export type AllocBatchStackParams = {
  AllocBatchList: undefined
  AllocBatchDetail: { batchId: number; blockName: string; woredaName: string }
}

export type CustomersStackParams = {
  CustomersList: undefined
  CustomerDetail: { customerId: number; customerType: 'individual' | 'organization'; isOwn: boolean }
}

export type DeliveryTabParams = {
  Deliveries: undefined
  Customers: undefined
  Profile: undefined
}

export type OrgTabParams = {
  Store: undefined
  Orders: undefined
  Notifications: undefined
  Profile: undefined
}
