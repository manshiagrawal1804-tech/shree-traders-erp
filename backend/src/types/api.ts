export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  errors?: unknown;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface HealthCheckData {
  status: "ok";
  uptime: number;
  timestamp: string;
  environment: string;
  database: "connected" | "disconnected" | "connecting";
}
