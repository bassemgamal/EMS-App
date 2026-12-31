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
    const leaveSummaryRefreshSequence = useRef(0);
    const employeeActivationSequence = useRef(0);
    const skipNextAutoIndicatorRefresh = useRef(false);
    const { user, loading: authLoading } = useAuth();
    const pathname = usePathname();
    const employeeId = activeEmployee?.employee_id;

    const refreshEmployeeHeaderData = useCallback(async (targetEmployeeId = employeeId) => {
        if (!targetEmployeeId) return;
        const requestSequence = ++headerRefreshSequence.current;
        const [gradesResponse, jobDetailsResponse, transfersResponse] = await Promise.all([
            apiFetch(`http://localhost:5001/api/details/${targetEmployeeId}/grades`),
            apiFetch(`http://localhost:5001/api/details/${targetEmployeeId}/job-details`),
            apiFetch(`http://localhost:5001/api/details/${targetEmployeeId}/transfers`)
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
            employeeId: targetEmployeeId,
            currentGrade: grades?.current_grade || null,
            workSystem: jobDetails?.work_system || 'عمل كامل',
            workSystemEndDate: jobDetails?.work_system_end_date || null
        });
        setActiveEmployee(previous => String(previous?.employee_id) === String(targetEmployeeId)
            ? {
                ...previous,
                current_grade: grades?.current_grade || null,
                work_system: jobDetails?.work_system || 'عمل كامل',
                employment_status: employmentStatus
            }
            : previous);
    }, [employeeId]);

    const refreshLeaveSummary = useCallback(async (targetEmployeeId = employeeId) => {
        if (!targetEmployeeId) return;
        const requestSequence = ++leaveSummaryRefreshSequence.current;
        try {
            const res = await apiFetch(`http://localhost:5001/api/details/${targetEmployeeId}/leave-summary`);
            if (!res.ok) throw new Error('تعذر تحميل ملخص الإجازات');
            const summary = await res.json();
            if (requestSequence !== leaveSummaryRefreshSequence.current) return;
            setLeaveSummary(summary);
            setLeaveSummaryError('');
        } catch (error) {
            if (requestSequence === leaveSummaryRefreshSequence.current) {
                setLeaveSummaryError('تعذر الاتصال بخادم الإجازات. تحقق من تشغيل الخادم ثم أعد تحميل الصفحة.');
            }
            throw error;
        }
    }, [employeeId]);

    const refreshEmployeeIndicators = useCallback(async (targetEmployeeId = employeeId) => {
        if (!targetEmployeeId) return;
        const results = await Promise.allSettled([
            refreshEmployeeHeaderData(targetEmployeeId),
            refreshLeaveSummary(targetEmployeeId)
        ]);
        const failures = results.filter(result => result.status === 'rejected');
        if (failures.length) {
            failures.forEach(result => console.error('Employee indicator refresh failed:', result.reason));
            throw new Error('تعذر تحديث جميع مؤشرات الموظف');
        }
    }, [employeeId, refreshEmployeeHeaderData, refreshLeaveSummary]);

    const activateEmployee = useCallback(async (employee) => {
        if (!employee?.employee_id) throw new Error('بيانات الموظف غير صالحة');
        const activationSequence = ++employeeActivationSequence.current;
        const targetEmployeeId = employee.employee_id;
        const isDifferentEmployee = String(activeEmployee?.employee_id) !== String(targetEmployeeId);
        if (isDifferentEmployee) {
            skipNextAutoIndicatorRefresh.current = true;
            setEmployeeHeaderData(null);
            setLeaveSummary(null);
            setLeaveSummaryError('');
        }
        setActiveEmployee(employee);
        await refreshEmployeeIndicators(targetEmployeeId);
        return activationSequence === employeeActivationSequence.current;
    }, [activeEmployee?.employee_id, refreshEmployeeIndicators]);

    const clearActiveEmployee = useCallback(() => {
        headerRefreshSequence.current += 1;
        leaveSummaryRefreshSequence.current += 1;
        employeeActivationSequence.current += 1;
        skipNextAutoIndicatorRefresh.current = false;
        localStorage.removeItem('activeEmployee');
        setActiveEmployee(null);
        setEmployeeHeaderData(null);
        setLeaveSummary(null);
        setLeaveSummaryError('');
    }, []);

    useEffect(() => {
        const saved = localStorage.getItem('activeEmployee');
        if (!saved) return;
        try {
            setActiveEmployee(JSON.parse(saved));
        } catch {
            localStorage.removeItem('activeEmployee');
            setActiveEmployee(null);
        }
    }, []);

    useEffect(() => {
        if (activeEmployee) {
            localStorage.setItem('activeEmployee', JSON.stringify(activeEmployee));
        }
    }, [activeEmployee]);

    useEffect(() => {
        if (authLoading || !user || pathname === '/login' || !activeEmployee) return;
        if (skipNextAutoIndicatorRefresh.current) {
            skipNextAutoIndicatorRefresh.current = false;
            return;
        }
        refreshEmployeeIndicators().catch(error => console.error('Failed to load employee indicators:', error));
    }, [activeEmployee?.employee_id, authLoading, pathname, user, refreshEmployeeIndicators]);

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
            activateEmployee,
            clearActiveEmployee,
            employeeHeaderData,
            refreshEmployeeHeaderData,
            refreshEmployeeIndicators,
            leaveSummary,
            leaveSummaryError,
            refreshLeaveSummary
        }}>
            {children}
        </EmployeeContext.Provider>
    );
};

export const useEmployee = () => useContext(EmployeeContext);
