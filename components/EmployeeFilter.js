"use client";
import { useState, useEffect } from 'react';
import { apiFetch } from '@/utils/api';
import FormField from '@/components/FormField';
import styles from './EmployeeFilter.module.css';

export default function EmployeeFilter({ onFilterChange }) {
    const [functionalGroups, setFunctionalGroups] = useState([]);
    const [employmentStatuses, setEmploymentStatuses] = useState([]);
    const [governorates, setGovernorates] = useState([]);
    const [workplaces, setWorkplaces] = useState([]);
    const [functionalGroupValue, setFunctionalGroupValue] = useState('');
    const [employmentStatusValue, setEmploymentStatusValue] = useState('');
    const [governorateValue, setGovernorateValue] = useState('');
    const [workplaceValue, setWorkplaceValue] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const fetchReferenceData = async () => {
        setLoading(true);
        try {
            const [fgRes, esRes, govRes, wpRes] = await Promise.all([
                apiFetch('/api/reference-data/values?category=functional_group'),
                apiFetch('/api/reference-data/values?category=functional_status'),
                apiFetch('/api/reference-data/values?category=governorate'),
                apiFetch('/api/reference-data/values?category=transfer_destination'),
            ]);
            if (fgRes.ok) {
                const data = await fgRes.json();
                setFunctionalGroups(Array.isArray(data) ? data : []);
            }
            if (esRes.ok) {
                const data = await esRes.json();
                setEmploymentStatuses(Array.isArray(data) ? data : []);
            }
            if (govRes.ok) {
                const data = await govRes.json();
                setGovernorates(Array.isArray(data) ? data : []);
            }
            if (wpRes.ok) {
                const data = await wpRes.json();
                setWorkplaces(Array.isArray(data) ? data : []);
            }
        } catch (err) {
            setError('تعذر تحميل خيارات التصفية');
            console.error('Failed to fetch reference data:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchReferenceData();
    }, []);

    const handleFunctionalGroupChange = (e) => {
        const val = e.target.value;
        setFunctionalGroupValue(val);
        onFilterChange('functional_group', val);
    };

    const handleEmploymentStatusChange = (e) => {
        const val = e.target.value;
        setEmploymentStatusValue(val);
        onFilterChange('employment_status', val);
    };

    const handleGovernorateChange = (e) => {
        const val = e.target.value;
        setGovernorateValue(val);
        onFilterChange('governorate', val);
    };

    const handleWorkplaceChange = (e) => {
        const val = e.target.value;
        setWorkplaceValue(val);
        onFilterChange('to_workplace', val);
    };

    if (loading) {
        return <div className={styles.loading}>جاري تحميل خيارات التصفية...</div>;
    }

    if (error) {
        return <div className={styles.error}>{error}</div>;
    }

    return (
        <div className={styles.container}>
            <h3 className={styles.title}>تصفية الموظفين</h3>
            <div className={styles.filterGrid}>
                <FormField
                    label="المجموعة الوظيفية"
                    type="select"
                    value={functionalGroupValue}
                    onChange={handleFunctionalGroupChange}
                    options={functionalGroups}
                    placeholder="جميع المجموعات"
                />
                <FormField
                    label="الحالة الوظيفية"
                    type="select"
                    value={employmentStatusValue}
                    onChange={handleEmploymentStatusChange}
                    options={employmentStatuses}
                    placeholder="جميع الحالات"
                />
                <FormField
                    label="المحافظة"
                    type="select"
                    value={governorateValue}
                    onChange={handleGovernorateChange}
                    options={governorates}
                    placeholder="جميع المحافظات"
                />
                <FormField
                    label="الجهة"
                    type="select"
                    value={workplaceValue}
                    onChange={handleWorkplaceChange}
                    options={workplaces}
                    placeholder="جميع الجهات"
                />
            </div>
        </div>
    );
}
