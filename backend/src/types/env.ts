export interface AppEnv {
  NODE_ENV: "development" | "test" | "production";
  PORT: number;
  MONGO_URI: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  CORS_ORIGIN: string;
}
