// import axios from "axios";

// export const axiosInstance = axios.create({
//     baseURL: import.meta.env.MODE === "development" ? "http://localhost:3000/api" : "/api",
//     withCredentials: true,
// });



import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL?.replace(/\/+$/, "");

export const axiosInstance = axios.create({
    baseURL: import.meta.env.DEV
        ? "http://localhost:3000/api"
        : `${API_URL}/api`,
    withCredentials: true,
});
