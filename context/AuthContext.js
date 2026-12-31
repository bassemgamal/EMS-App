"use client";
import React, { createContext, useContext, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(null);
    const [loading, setLoading] = useState(true);
    const router = useRouter();

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        const storedToken = localStorage.getItem('token');
        if (!storedUser || !storedToken) {
            localStorage.removeItem('user');
            localStorage.removeItem('token');
            setLoading(false);
            return;
        }

        try {
            setUser(JSON.parse(storedUser));
            setToken(storedToken);
        } catch {
            localStorage.removeItem('user');
            localStorage.removeItem('token');
            setUser(null);
            setToken(null);
        }
        setLoading(false);
    }, []);

    const login = async (username, password) => {
        try {
            const res = await fetch('http://localhost:5001/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });

            if (!res.ok) {
                const error = await res.json();
                throw new Error(error.message || 'Login failed');
            }

            const data = await res.json();
            localStorage.setItem('user', JSON.stringify(data.user));
            localStorage.setItem('token', data.token);
            setUser(data.user);
            setToken(data.token);
            window.location.assign('/');
            return { success: true };
        } catch (error) {
            return { success: false, message: error.message };
        }
    };

    const logout = () => {
        setUser(null);
        setToken(null);
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        router.push('/login');
    };

    // Helper to check if user has required role
    const hasRole = (allowedRoles) => {
        return user && allowedRoles.includes(user.role);
    };

    // Sync the logged-in user's profile after a self edit (full_name/username/role).
    // Updates React state and localStorage.user only; the token/JWT is unchanged so
    // the JWT role stays stale until the user re-logs in. No password/hash fields
    // are ever written to localStorage.
    const syncUser = (updatedUser) => {
        const sanitized = {
            id: updatedUser.id,
            username: updatedUser.username,
            role: updatedUser.role,
            full_name: updatedUser.full_name
        };
        setUser(sanitized);
        localStorage.setItem('user', JSON.stringify(sanitized));
    };

    return (
        <AuthContext.Provider value={{ user, token, loading, login, logout, hasRole, syncUser }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
