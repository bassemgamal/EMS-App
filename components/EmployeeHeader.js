"use client";
import { useState, useEffect } from 'react';
import { useEmployee } from '@/context/EmployeeContext';
import { apiFetch } from '@/utils/api';
import styles from './EmployeeHeader.module.css';

const API = 'http://localhost:5001';

const EmployeeHeader = ({ currentGrade, jobDetailsVersion }) => {
    const { activeEmployee, setActiveEmployee, leaveSummary } = useEmployee();
    const [statusLoading, setStatusLoading] = useState(false);
    const [workSystem, setWorkSystem] = useState(null);
    const employeeId = activeEmployee?.employee_id;

    useEffect(() => {
        if (!employeeId) return;
        let isCurrentEmployee = true;
        setStatusLoading(true);
        apiFetch(`${API}/api/details/${employeeId}/transfers`)
            .then(res => {
                if (!res.ok) throw new Error('فشل تحميل الحالة');
                return res.json();
            })
            .then(data => {
                const records = Array.isArray(data) ? data : [];
                const effectiveRecord = records.find((record) =>
                    record.is_executed === 1
                    || record.is_executed === true
                    || !['نقل', 'إعارة', 'ندب'].includes(record.transfer_type)
                );
                if (isCurrentEmployee) {
                    setActiveEmployee(previous => previous?.employee_id === employeeId
                        ? { ...previous, employment_status: effectiveRecord?.transfer_type || null }
                        : previous);
                }
            })
            .catch(error => console.error('Failed to load employment status:', error))
            .finally(() => {
                if (isCurrentEmployee) setStatusLoading(false);
            });
        return () => {
            isCurrentEmployee = false;
        };
    }, [employeeId, setActiveEmployee]);

    useEffect(() => {
        if (!employeeId) {
            setWorkSystem(null);
            return;
        }

        let isCurrentEmployee = true;
        setWorkSystem(null);
        apiFetch(`${API}/api/details/${employeeId}/job-details`)
            .then(res => {
                if (!res.ok) throw new Error('فشل تحميل نظام العمل');
                return res.json();
            })
            .then(data => {
                if (isCurrentEmployee) setWorkSystem(data?.work_system || null);
            })
            .catch(error => {
                console.error('Failed to load work system:', error);
                if (isCurrentEmployee) setWorkSystem(null);
            });

        return () => {
            isCurrentEmployee = false;
        };
    }, [employeeId, jobDetailsVersion]);

    const statusLabel = statusLoading ? 'جاري التحميل...' : (activeEmployee?.employment_status || '---');

    const leaveStatus = leaveSummary?.activeLeaveStatus || 'لا يوجد';
    const activeLeaveType = leaveSummary?.activeLeaveType;
    const hajjUsed = !!leaveSummary?.hajjUsed;
    const absenceSummary = leaveSummary?.absenceSummary;

    if (!activeEmployee) return null;

    return (
        <div className={styles.header}>
            <div className={styles.info}>
                <div className={styles.avatar}>
                    {activeEmployee.full_name?.charAt(0)}
                </div>
                <div>
                    <h2 className={styles.name}>{activeEmployee.full_name}</h2>
                    <p className={styles.meta}>
                        المسلسل: <span>{activeEmployee.serial_number}</span> |
                        الرقم القومي: <span>{activeEmployee.national_id}</span>
                    </p>
                </div>
            </div>
            <div className={styles.badges}>
                {currentGrade !== undefined && (
                    <div className={styles.gradeBadge}>
                        الدرجة الحالية: {currentGrade || '---'}
                    </div>
                )}
                <div className={styles.badge}>
                    الحالة: {statusLabel}
                </div>
                {workSystem && (
                    <div className={styles.workSystemBadge}>
                        نظام العمل: {workSystem}
                    </div>
                )}
                <div className={styles.leaveBadge}>
                    إجازة/ غياب: {leaveStatus === 'سارية' && activeLeaveType ? `${activeLeaveType} - ` : ''}{leaveStatus}
                    {hajjUsed && <span className={styles.hajjTag}>حج مستخدم</span>}
                </div>
                {!leaveSummary ? (
                    <div className={styles.absenceBadge}>جاري تحميل مؤشر الغياب...</div>
                ) : absenceSummary ? (
                    <div
                        className={`${styles.absenceBadge} ${absenceSummary.eligible ? styles.absenceEligible : ''}`}
                        title={`الفترة: ${absenceSummary.periodStart} إلى ${absenceSummary.periodEnd}`}
                    >
                        غياب: {absenceSummary.totalDays}/30 يوم | متصل: {absenceSummary.longestConsecutiveDays}/15
                        {absenceSummary.eligible && <span>يستحق الفصل</span>}
                    </div>
                ) : (
                    <div className={styles.absenceBadge} title="حدد بداية ونهاية رصيد الإجازات لاحتساب الغياب">
                        الغياب: فترة الرصيد غير محددة
                    </div>
                )}
            </div>
        </div>
    );
};

export default EmployeeHeader;
