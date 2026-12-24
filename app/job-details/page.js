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
        job_title: '',
        work_system: '',
        work_system_start_date: '',
        work_system_end_date: ''
    });
    const [assignedWorkOptions, setAssignedWorkOptions] = useState([]);
    const [jobTitleOptions, setJobTitleOptions] = useState([]);
    const [workSystemOptions, setWorkSystemOptions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [optionsLoading, setOptionsLoading] = useState(false);
    const [jobDetailsVersion, setJobDetailsVersion] = useState(0);
    const [periods, setPeriods] = useState([]);
    const [periodsLoading, setPeriodsLoading] = useState(false);
    const [editingPeriodId, setEditingPeriodId] = useState(null);
    const [deletingPeriodId, setDeletingPeriodId] = useState(null);

    const isTimeBound = (value) => value != null && String(value).includes('%');

    const toDateOnly = (value) => {
        if (!value) return '';
        if (value instanceof Date) {
            const pad = (n) => String(n).padStart(2, '0');
            return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
        }
        return String(value).slice(0, 10);
    };

    const fmt = (d) => {
        const s = toDateOnly(d);
        if (!s) return '---';
        return new Date(`${s}T00:00:00Z`).toLocaleDateString('ar-EG');
    };

    const durationDays = (start, end) => {
        if (!start || !end) return '---';
        const s = new Date(`${toDateOnly(start)}T00:00:00Z`);
        const e = new Date(`${toDateOnly(end)}T00:00:00Z`);
        const days = Math.ceil((e - s) / (24 * 60 * 60 * 1000)) + 1;
        return `${days} يوم`;
    };

    useEffect(() => {
        if (!activeEmployee) return;
        setLoading(true);
        apiFetch(`${API}/api/details/${activeEmployee.employee_id}/job-details`)
            .then(res => {
                if (!res.ok) throw new Error('فشل تحميل البيانات الوظيفية');
                return res.json();
            })
            .then(data => {
                if (data) setFormData({
                    assigned_work: data.assigned_work || '',
                    job_title: data.job_title || '',
                    work_system: data.work_system || '',
                    work_system_start_date: data.work_system_start_date || '',
                    work_system_end_date: data.work_system_end_date || ''
                });
            })
            .catch(err => console.error('Fetch failed:', err))
            .finally(() => setLoading(false));
    }, [activeEmployee]);

    useEffect(() => {
        if (!activeEmployee) return;
        setPeriodsLoading(true);
        apiFetch(`${API}/api/reports/work-system-periods/${activeEmployee.employee_id}`)
            .then(res => res.ok ? res.json() : [])
            .then(data => setPeriods(Array.isArray(data) ? data : []))
            .catch(err => console.error('Failed to load periods:', err))
            .finally(() => setPeriodsLoading(false));
    }, [activeEmployee]);

    useEffect(() => {
        setOptionsLoading(true);
        Promise.all([
            apiFetch(`${API}/api/reference-data/values?category=assigned_work`).then(res => res.ok ? res.json() : []),
            apiFetch(`${API}/api/reference-data/values?category=job_title`).then(res => res.ok ? res.json() : []),
            apiFetch(`${API}/api/reference-data/values?category=work_system`).then(res => res.ok ? res.json() : [])
        ])
            .then(([aw, jt, ws]) => {
                setAssignedWorkOptions(Array.isArray(aw) ? aw : []);
                setJobTitleOptions(Array.isArray(jt) ? jt : []);
                setWorkSystemOptions(Array.isArray(ws) ? ws : []);
            })
            .catch(err => console.error('Failed to load reference options:', err))
            .finally(() => setOptionsLoading(false));
    }, []);

    const handleSave = async () => {
        if (!canEdit) return;
        if (isTimeBound(formData.work_system)) {
            if (!formData.work_system_start_date || !formData.work_system_end_date) {
                alert('تاريخ البداية والنهاية مطلوبان لنظام العمل المؤقت');
                return;
            }
            if (formData.work_system_end_date < formData.work_system_start_date) {
                alert('تاريخ الانتهاء يجب أن يكون بعد أو مساوٍ لتاريخ البداية');
                return;
            }
        }
        setSaving(true);
        try {
            const response = await apiFetch(`${API}/api/details/${activeEmployee.employee_id}/job-details`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    assigned_work: formData.assigned_work,
                    job_title: formData.job_title,
                    work_system: formData.work_system,
                    work_system_start_date: isTimeBound(formData.work_system) ? formData.work_system_start_date : null,
                    work_system_end_date: isTimeBound(formData.work_system) ? formData.work_system_end_date : null
                })
            });
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.message || 'فشل حفظ البيانات الوظيفية');
            }

            if (editingPeriodId && isTimeBound(formData.work_system) && formData.work_system_start_date && formData.work_system_end_date) {
                await apiFetch(`${API}/api/reports/work-system-periods/${editingPeriodId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        work_system: formData.work_system,
                        start_date: formData.work_system_start_date,
                        end_date: formData.work_system_end_date
                    })
                });
            }

            setEditingPeriodId(null);
            setJobDetailsVersion(version => version + 1);
            alert('تم حفظ البيانات الوظيفية بنجاح!');
        } catch (error) {
            console.error('Save failed:', error);
            alert(error.message || 'فشل حفظ البيانات الوظيفية');
        } finally {
            setSaving(false);
        }
    };

    const handleDeletePeriod = async (periodId) => {
        if (!canEdit) return;
        if (!window.confirm('هل أنت متأكد من حذف هذا السجل؟')) return;
        setDeletingPeriodId(periodId);
        try {
            await apiFetch(`${API}/api/reports/work-system-periods/${periodId}`, {
                method: 'DELETE'
            });
            setPeriods(prev => prev.filter(p => p.period_id !== periodId));
            if (editingPeriodId === periodId) setEditingPeriodId(null);
        } catch (error) {
            console.error('Delete failed:', error);
            alert('فشل حذف السجل');
        } finally {
            setDeletingPeriodId(null);
        }
    };

    const handleEditPeriod = (period) => {
        if (!canEdit) return;
        setEditingPeriodId(period.period_id);
        setFormData({
            assigned_work: formData.assigned_work,
            job_title: formData.job_title,
            work_system: period.work_system,
            work_system_start_date: toDateOnly(period.start_date),
            work_system_end_date: toDateOnly(period.end_date)
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleCancelEdit = () => {
        setEditingPeriodId(null);
    };

    if (!activeEmployee) return <div className={styles.container}><p>برجاء اختيار موظف أولاً.</p></div>;

    return (
        <div className={styles.container}>
            <EmployeeHeader jobDetailsVersion={jobDetailsVersion} />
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
                        <FormField
                            disabled={!canEdit || optionsLoading}
                            label="نظام العمل"
                            type="select"
                            options={workSystemOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                            value={formData.work_system}
                            onChange={(e) => setFormData({ ...formData, work_system: e.target.value })}
                            required
                        />
                        {isTimeBound(formData.work_system) || formData.work_system_start_date || formData.work_system_end_date ? (
                            <>
                                <FormField
                                    disabled={!canEdit || optionsLoading}
                                    label="تاريخ بداية نظام العمل"
                                    type="date"
                                    value={formData.work_system_start_date}
                                    onChange={(e) => setFormData({ ...formData, work_system_start_date: e.target.value })}
                                />
                                <FormField
                                    disabled={!canEdit || optionsLoading}
                                    label="تاريخ نهاية نظام العمل"
                                    type="date"
                                    value={formData.work_system_end_date}
                                    onChange={(e) => setFormData({ ...formData, work_system_end_date: e.target.value })}
                                />
                            </>
                        ) : null}
                    </div>
                )}
            </Card>

            {periods.length > 0 && (
                <Card title="سجلات نظام العمل المؤقت">
                    {editingPeriodId && (
                        <div style={{ marginBottom: '1rem', padding: '0.75rem', background: 'var(--bg-main)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', color: 'var(--primary)' }}>
                            <strong>تعديل سجل رقم {editingPeriodId}</strong> — {' '}
                            <button onClick={handleCancelEdit} style={{ marginLeft: '0.5rem', background: 'none', border: '1px solid var(--border-color)', padding: '0.25rem 0.5rem', cursor: 'pointer', borderRadius: 'var(--radius-sm)' }}>
                                إلغاء التعديل
                            </button>
                        </div>
                    )}
                    <table className={styles.periodsTable}>
                        <thead>
                            <tr>
                                <th>نظام العمل</th>
                                <th>تاريخ البداية</th>
                                <th>تاريخ النهاية</th>
                                <th>المدة</th>
                                <th>الحالة</th>
                                <th>الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {periods.map((p) => (
                                <tr key={p.period_id}>
                                    <td>{p.work_system}</td>
                                    <td>{fmt(p.start_date)}</td>
                                    <td>{fmt(p.end_date)}</td>
                                    <td>{durationDays(p.start_date, p.end_date)}</td>
                                    <td>{p.status}</td>
                                    <td>
                                        <div style={{ display: 'flex', gap: '0.375rem', justifyContent: 'center' }}>
                                            {editingPeriodId === p.period_id ? (
                                                <button
                                                    onClick={() => handleSave()}
                                                    disabled={saving}
                                                    style={{ background: 'var(--success)', color: 'white', border: 'none', padding: '0.375rem 0.75rem', borderRadius: 'var(--radius-sm)', cursor: saving ? 'not-allowed' : 'pointer', fontSize: '0.75rem' }}
                                                >
                                                    حفظ
                                                </button>
                                            ) : (
                                                <button
                                                    onClick={() => handleEditPeriod(p)}
                                                    disabled={!canEdit || deletingPeriodId === p.period_id}
                                                    style={{ background: 'var(--primary)', color: 'white', border: 'none', padding: '0.375rem 0.75rem', borderRadius: 'var(--radius-sm)', cursor: (!canEdit || deletingPeriodId === p.period_id) ? 'not-allowed' : 'pointer', fontSize: '0.75rem' }}
                                                >
                                                    تعديل
                                                </button>
                                            )}
                                            <button
                                                onClick={() => handleDeletePeriod(p.period_id)}
                                                disabled={!canEdit || deletingPeriodId === p.period_id}
                                                style={{ background: 'var(--danger)', color: 'white', border: 'none', padding: '0.375rem 0.75rem', borderRadius: 'var(--radius-sm)', cursor: (!canEdit || deletingPeriodId === p.period_id) ? 'not-allowed' : 'pointer', fontSize: '0.75rem' }}
                                            >
                                                حذف
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </Card>
            )}

        </div>
    );
}
