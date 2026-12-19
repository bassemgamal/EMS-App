"use client";
import React, { createContext, useContext, useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/utils/api';

const EmployeeContext = createContext();

export const EmployeeProvider = ({ children }) => {
    const [activeEmployee, setActiveEmployee] = useState(null);
    const [leaveSummary, setLeaveSummary] = useState(null);
    const [leaveSummaryError, setLeaveSummaryError] = useState('');
    const { user, loading: authLoading } = useAuth();
    const pathname = usePathname();

    const refreshLeaveSummary = async () => {
        if (!activeEmployee) return;
        try {
            const res = await apiFetch(`http://localhost:5001/api/details/${activeEmployee.employee_id}/leave-summary`);
            if (!res.ok) throw new Error('تعذر تحميل ملخص الإجازات');
            setLeaveSummary(await res.json());
            setLeaveSummaryError('');
        } catch (error) {
            setLeaveSummaryError('تعذر الاتصال بخادم الإجازات. تحقق من تشغيل الخادم ثم أعد تحميل الصفحة.');
            throw error;
        }
    };

    useEffect(() => {
        const saved = localStorage.getItem('activeEmployee');
        if (saved) setActiveEmployee(JSON.parse(saved));
    }, []);

    useEffect(() => {
        if (activeEmployee) {
            localStorage.setItem('activeEmployee', JSON.stringify(activeEmployee));
        }
    }, [activeEmployee]);

    useEffect(() => {
        if (authLoading || !user || pathname === '/login' || !activeEmployee) return;
        refreshLeaveSummary().catch(error => console.error('Failed to load leave summary:', error));
    }, [activeEmployee?.employee_id, authLoading, pathname, user]);

    return (
        <EmployeeContext.Provider value={{ activeEmployee, setActiveEmployee, leaveSummary, leaveSummaryError, refreshLeaveSummary }}>
            {children}
        </EmployeeContext.Provider>
    );
};

export const useEmployee = () => useContext(EmployeeContext);
