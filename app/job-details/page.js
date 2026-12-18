"use client";
import { useState, useEffect } from 'react';
import { useEmployee } from '@/context/EmployeeContext';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/utils/api';
import EmployeeHeader from '@/components/EmployeeHeader';
import Card from '@/components/Card';
import FormField from '@/components/FormField';
import styles from './page.module.css';

const API = 'http://localhost:5001';

export default function JobDetailsPage() {
    const { activeEmployee } = useEmployee();
    const { hasRole } = useAuth();
    const canEdit = hasRole(['ADMIN', 'MANAGER']);

    const [formData, setFormData] = useState({
        assigned_work: '',
        job_title: ''
    });
    const [assignedWorkOptions, setAssignedWorkOptions] = useState([]);
    const [jobTitleOptions, setJobTitleOptions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [optionsLoading, setOptionsLoading] = useState(false);

    useEffect(() => {
        if (!activeEmployee) return;
        setLoading(true);
        apiFetch(`${API}/api/details/${activeEmployee.employee_id}/job-details`)
            .then(res => res.json())
            .then(data => {
                if (data) setFormData({ assigned_work: data.assigned_work || '', job_title: data.job_title || '' });
            })
            .catch(err => console.error('Fetch failed:', err))
            .finally(() => setLoading(false));
    }, [activeEmployee]);

    useEffect(() => {
        setOptionsLoading(true);
        Promise.all([
            apiFetch(`${API}/api/reference-data/values?category=assigned_work`).then(res => res.ok ? res.json() : []),
            apiFetch(`${API}/api/reference-data/values?category=job_title`).then(res => res.ok ? res.json() : [])
        ])
            .then(([aw, jt]) => {
                setAssignedWorkOptions(Array.isArray(aw) ? aw : []);
                setJobTitleOptions(Array.isArray(jt) ? jt : []);
            })
            .catch(err => console.error('Failed to load reference options:', err))
            .finally(() => setOptionsLoading(false));
    }, []);

    const handleSave = async () => {
        if (!canEdit) return;
        setSaving(true);
        try {
            await apiFetch(`${API}/api/details/${activeEmployee.employee_id}/job-details`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ assigned_work: formData.assigned_work, job_title: formData.job_title })
            });
            alert('تم حفظ البيانات الوظيفية بنجاح!');
        } catch (error) {
            console.error('Save failed:', error);
            alert('فشل حفظ البيانات الوظيفية');
        } finally {
            setSaving(false);
        }
    };

    if (!activeEmployee) return <div className={styles.container}><p>برجاء اختيار موظف أولاً.</p></div>;

    return (
        <div className={styles.container}>
            <EmployeeHeader />
            <Card title="البيانات الوظيفية" actions={
                canEdit ? (
                    <button onClick={handleSave} className={styles.saveBtn} disabled={saving}>
                        {saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}
                    </button>
                ) : (
                    <span className={styles.readonlyNote}>وضع العرض فقط</span>
                )
            }>
                {loading ? <p>جاري التحميل...</p> : (
                    <div className={styles.grid}>
                        <FormField
                            disabled={!canEdit || optionsLoading}
                            label="العمل المكلف به"
                            type="select"
                            options={assignedWorkOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                            value={formData.assigned_work}
                            onChange={(e) => setFormData({ ...formData, assigned_work: e.target.value })}
                            required
                        />
                        <FormField
                            disabled={!canEdit || optionsLoading}
                            label="المسمى الوظيفي"
                            type="select"
                            options={jobTitleOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                            value={formData.job_title}
                            onChange={(e) => setFormData({ ...formData, job_title: e.target.value })}
                            required
                        />
                    </div>
                )}
            </Card>
        </div>
    );
}
