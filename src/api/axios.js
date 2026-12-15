import axios from "axios";
import { mockAdapter } from "./mockBackend";

// By default the app runs on its built-in demo backend (see mockBackend.js), so it works as a static site.
// To use a real backend, build with VITE_USE_REAL_API=true; "/api" is then proxied (dev) or served by your host.
const useRealApi = import.meta.env.VITE_USE_REAL_API === "true";

const apiClient = axios.create({
  baseURL: "/api", // Vite will proxy to the backend (see vite.config.js)
  headers: {
    "Content-Type": "application/json",
  },
  ...(useRealApi ? {} : { adapter: mockAdapter }),
});

// 🔐 Automatically attach token to all requests
apiClient.interceptors.request.use(config => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default apiClient;
