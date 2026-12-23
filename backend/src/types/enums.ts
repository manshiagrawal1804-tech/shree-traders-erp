export enum UserRole {
  ADMIN = "ADMIN",
  SALES = "SALES",
}

export enum ProductUnit {
  PCS = "Pcs",
  KG = "Kg",
  BOX = "Box",
}

export enum OrderStatus {
  DRAFT = "DRAFT",
  CONFIRMED = "CONFIRMED",
  INVOICED = "INVOICED",
  CANCELLED = "CANCELLED",
}

export enum InventoryTransactionType {
  OPENING = "OPENING",
  SALE = "SALE",
  REVERSAL = "REVERSAL",
}
