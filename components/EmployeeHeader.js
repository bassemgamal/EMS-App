"use client";
import { useState, useEffect } from 'react';
import { useEmployee } from '@/context/EmployeeContext';
import { apiFetch } from '@/utils/api';
import styles from './EmployeeHeader.module.css';

const API = 'http://localhost:5001';

const EmployeeHeader = ({ currentGrade }) => {
    const { activeEmployee, leaveSummary } = useEmployee();
    const [functionalStatus, setFunctionalStatus] = useState(null);
    const [statusLoading, setStatusLoading] = useState(false);

    if (!activeEmployee) return null;

    useEffect(() => {
        setStatusLoading(true);
        apiFetch(`${API}/api/details/${activeEmployee.employee_id}/transfers`)
            .then(res => {
                if (!res.ok) throw new Error('فشل تحميل الحالة');
                return res.json();
            })
            .then(data => {
                const records = Array.isArray(data) ? data : [];
                setFunctionalStatus(records.length > 0 ? records[0].transfer_type : null);
            })
            .catch(() => setFunctionalStatus(null))
            .finally(() => setStatusLoading(false));
    }, [activeEmployee]);

    const statusLabel = statusLoading ? 'جاري التحميل...' : (functionalStatus || activeEmployee.employment_status || '---');

    const leaveStatus = leaveSummary?.activeLeaveStatus || 'لا يوجد';
    const hajjUsed = !!leaveSummary?.hajjUsed;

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
                <div className={styles.leaveBadge}>
                    الإجازة: {leaveStatus}
                    {hajjUsed && <span className={styles.hajjTag}>حج مستخدم</span>}
                </div>
            </div>
        </div>
    );
};

export default EmployeeHeader;
