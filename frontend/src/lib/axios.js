// import axios from "axios";

// export const axiosInstance = axios.create({
//     baseURL: import.meta.env.MODE === "development" ? "http://localhost:3000/api" : "/api",
//     withCredentials: true,
// });




import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL?.replace(/\/+$/, "");

// Stores the Clerk getToken function provided by App.jsx
let getAuthToken = null;

export const setAuthTokenGetter = (getter) => {
    getAuthToken = getter;
};

export const axiosInstance = axios.create({
    baseURL: import.meta.env.DEV
        ? "http://localhost:3000/api"
        : `${API_URL}/api`,
    withCredentials: true,
});

// Automatically attach Clerk token to every API request
axiosInstance.interceptors.request.use(
    async (config) => {
        if (getAuthToken) {
            const token = await getAuthToken();

            if (token) {
                config.headers.Authorization = `Bearer ${token}`;
            }
        }

        return config;
    },
    (error) => Promise.reject(error)
);

