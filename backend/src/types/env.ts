export interface AppEnv {
  NODE_ENV: "development" | "test" | "production";
  PORT: number;
  MONGO_URI: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  CORS_ORIGIN: string;

  SELLER_NAME: string;
  SELLER_ADDRESS: string;
  SELLER_GSTIN: string;
  SELLER_PHONE?: string | undefined;
  SELLER_EMAIL?: string | undefined;
}