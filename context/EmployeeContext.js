"use client";
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/utils/api';

const EmployeeContext = createContext();

export const EmployeeProvider = ({ children }) => {
    const [activeEmployee, setActiveEmployee] = useState(null);
    const [employeeHeaderData, setEmployeeHeaderData] = useState(null);
    const [leaveSummary, setLeaveSummary] = useState(null);
    const [leaveSummaryError, setLeaveSummaryError] = useState('');
    const headerRefreshSequence = useRef(0);
    const { user, loading: authLoading } = useAuth();
    const pathname = usePathname();
    const employeeId = activeEmployee?.employee_id;

    const refreshEmployeeHeaderData = useCallback(async () => {
        if (!employeeId) return;
        const requestSequence = ++headerRefreshSequence.current;
        const [gradesResponse, jobDetailsResponse, transfersResponse] = await Promise.all([
            apiFetch(`http://localhost:5001/api/details/${employeeId}/grades`),
            apiFetch(`http://localhost:5001/api/details/${employeeId}/job-details`),
            apiFetch(`http://localhost:5001/api/details/${employeeId}/transfers`)
        ]);
        if (!gradesResponse.ok) throw new Error('تعذر تحميل الدرجة الحالية');
        if (!jobDetailsResponse.ok) throw new Error('تعذر تحميل نظام العمل');
        if (!transfersResponse.ok) throw new Error('تعذر تحميل الحالة الوظيفية');

        const [grades, jobDetails, transfers] = await Promise.all([
            gradesResponse.json(),
            jobDetailsResponse.json(),
            transfersResponse.json()
        ]);
        if (requestSequence !== headerRefreshSequence.current) return;
        const records = Array.isArray(transfers) ? transfers : [];
        const effectiveRecord = records.find((record) =>
            record.is_executed === 1
            || record.is_executed === true
            || !['نقل', 'إعارة', 'ندب'].includes(record.transfer_type)
        );
        const employmentStatus = effectiveRecord?.transfer_type || null;
        setEmployeeHeaderData({
            employeeId,
            currentGrade: grades?.current_grade || null,
            workSystem: jobDetails?.work_system || 'عمل كامل',
            workSystemEndDate: jobDetails?.work_system_end_date || null
        });
        setActiveEmployee(previous => previous?.employee_id === employeeId
            ? {
                ...previous,
                current_grade: grades?.current_grade || null,
                work_system: jobDetails?.work_system || 'عمل كامل',
                employment_status: employmentStatus
            }
            : previous);
    }, [employeeId]);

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

    useEffect(() => {
        if (authLoading || !user || pathname === '/login' || !activeEmployee) return;
        refreshEmployeeHeaderData().catch(error => console.error('Failed to load employee header data:', error));
    }, [activeEmployee?.employee_id, authLoading, pathname, user, refreshEmployeeHeaderData]);

    useEffect(() => {
        const endDate = employeeHeaderData && employeeHeaderData.employeeId === employeeId
            ? employeeHeaderData.workSystemEndDate
            : null;
        if (!endDate || !String(employeeHeaderData?.workSystem || '').includes('%')) return;

        const expiration = new Date(`${String(endDate).slice(0, 10)}T00:00:00`);
        expiration.setDate(expiration.getDate() + 1);
        expiration.setMinutes(expiration.getMinutes() + 1);
        let timeoutId;
        const refreshAtExpiration = () => {
            const remaining = expiration.getTime() - Date.now();
            if (remaining <= 0) {
                refreshEmployeeHeaderData().catch(error => console.error('Failed to refresh expired work system:', error));
                return;
            }
            timeoutId = setTimeout(refreshAtExpiration, Math.min(remaining, 2147483647));
        };
        refreshAtExpiration();
        return () => clearTimeout(timeoutId);
    }, [
        employeeHeaderData?.employeeId,
        employeeHeaderData?.workSystem,
        employeeHeaderData?.workSystemEndDate,
        employeeId,
        refreshEmployeeHeaderData
    ]);

    return (
        <EmployeeContext.Provider value={{
            activeEmployee,
            setActiveEmployee,
            employeeHeaderData,
            refreshEmployeeHeaderData,
            leaveSummary,
            leaveSummaryError,
            refreshLeaveSummary
        }}>
            {children}
        </EmployeeContext.Provider>
    );
};

export const useEmployee = () => useContext(EmployeeContext);
