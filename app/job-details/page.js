"use client";
import { useState, useEffect, useCallback } from 'react';
import { useEmployee } from '@/context/EmployeeContext';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/utils/api';
import EmployeeHeader from '@/components/EmployeeHeader';
import Card from '@/components/Card';
import FormField from '@/components/FormField';
import Button from '@/components/Button';
import ArchivePanel from '@/components/ArchivePanel';
import { printArchiveDocument } from '@/utils/printArchiveDocument';
import styles from './page.module.css';

const API = 'http://localhost:5001';

const ARCHIVE_STATUSES = {
    draft: { label: 'مسودة', className: 'archiveStatusDraft' },
    'pending-review': { label: 'قيد المراجعة', className: 'archiveStatusPending' },
    rejected: { label: 'مرفوضة', className: 'archiveStatusRejected' },
    approved: { label: 'معتمدة', className: 'archiveStatusApproved' },
    archived: { label: 'مؤرشفة', className: 'archiveStatusArchived' },
    deleted: { label: 'محذوفة', className: 'archiveStatusDeleted' }
};

export default function JobDetailsPage() {
    const { activeEmployee, refreshEmployeeHeaderData } = useEmployee();
    const { hasRole, user } = useAuth();
    const canEdit = hasRole(['ADMIN', 'MANAGER']);
    const canArchive = hasRole(['ARCHIVER', 'MANAGER', 'ADMIN']);
    const canManageArchive = hasRole(['MANAGER', 'ADMIN']);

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
    const [archiveModal, setArchiveModal] = useState(null);
    const [archiveDocuments, setArchiveDocuments] = useState([]);
    const [archiveStatusLoading, setArchiveStatusLoading] = useState(false);
    const [archiveStatusError, setArchiveStatusError] = useState(null);
    const [optionsLoading, setOptionsLoading] = useState(false);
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

    const loadPeriods = useCallback(async () => {
        if (!activeEmployee) return;
        setPeriodsLoading(true);
        try {
            const response = await apiFetch(`${API}/api/reports/work-system-periods/${activeEmployee.employee_id}`);
            const data = response.ok ? await response.json() : [];
            setPeriods(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error('Failed to load periods:', err);
        } finally {
            setPeriodsLoading(false);
        }
    }, [activeEmployee]);

    useEffect(() => {
        loadPeriods();
    }, [loadPeriods]);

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

    const loadWorkSystemArchiveDocuments = useCallback(async () => {
        const employeeId = activeEmployee?.employee_id;
        if (!employeeId || !canArchive) {
            setArchiveDocuments([]);
            setArchiveStatusLoading(false);
            setArchiveStatusError(null);
            return;
        }

        setArchiveDocuments([]);
        setArchiveStatusLoading(true);
        setArchiveStatusError(null);
        try {
            const response = await apiFetch(`${API}/api/archive/${employeeId}/documents?category_code=work-system-65`);
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.message || 'فشل تحميل حالة الأرشفة');
            }
            const data = await response.json();
            if (!Array.isArray(data) && !Array.isArray(data?.documents)) {
                throw new Error('استجابة حالة الأرشفة غير صالحة');
            }
            setArchiveDocuments(Array.isArray(data) ? data : data.documents);
        } catch (error) {
            console.error('Failed to load work-system archive documents:', error);
            setArchiveStatusError('تعذر تحميل حالة الأرشفة');
        } finally {
            setArchiveStatusLoading(false);
        }
    }, [activeEmployee?.employee_id, canArchive]);

    useEffect(() => {
        loadWorkSystemArchiveDocuments();
    }, [loadWorkSystemArchiveDocuments]);

    const getPeriodArchiveDocument = (period) => archiveDocuments.find((document) => (
        document.source_module === 'job-details'
        && String(document.source_record_id) === String(period.period_id)
    ));

    const canModifyArchiveDocument = (document) => {
        if (!['draft', 'pending-review', 'rejected'].includes(document.status)) return false;
        return canManageArchive || String(document.created_by) === String(user?.id ?? user?.employee_id);
    };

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
            await loadPeriods();
            let headerRefreshFailed = false;
            try {
                await refreshEmployeeHeaderData();
            } catch (error) {
                console.error('Failed to refresh employee header after saving job details:', error);
                headerRefreshFailed = true;
            }
            alert(headerRefreshFailed
                ? 'تم حفظ البيانات الوظيفية، لكن تعذر تحديث مؤشرات رأس الموظف. يرجى إعادة تحميل الصفحة.'
                : 'تم حفظ البيانات الوظيفية بنجاح!');
        } catch (error) {
            console.error('Save failed:', error);
            alert(error.message || 'فشل حفظ البيانات الوظيفية');
        } finally {
            setSaving(false);
        }
    };

    const handleDeletePeriod = async (periodId) => {
        if (!canEdit) return;
        if (!window.confirm(`تحذير: سيتم حذف سجل الفترة رقم ${periodId} نهائيًا، وحذف جميع مستندات وملفات الأرشيف المرتبطة به. لا يمكن التراجع عن هذا الإجراء. هل تريد المتابعة؟`)) return;
        setDeletingPeriodId(periodId);
        try {
            const response = await apiFetch(`${API}/api/reports/work-system-periods/${periodId}`, {
                method: 'DELETE'
            });
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.error || errorData.message || 'فشل حذف السجل والأرشيف المرتبط به.');
            }
            const result = await response.json();
            setPeriods(prev => prev.filter(p => p.period_id !== periodId));
            if (editingPeriodId === periodId) setEditingPeriodId(null);
            let headerRefreshFailed = false;
            try {
                await refreshEmployeeHeaderData();
            } catch (error) {
                console.error('Failed to refresh employee header after deleting work-system period:', error);
                headerRefreshFailed = true;
            }
            await loadWorkSystemArchiveDocuments();
            const message = result.cleanupPending
                ? 'تم حذف السجل ومستندات الأرشيف، لكن تعذر حذف بعض الملفات من وحدة التخزين؛ يرجى مراجعة مسؤول النظام.'
                : `تم حذف السجل وجميع مستندات الأرشيف المرتبطة به نهائيًا (${result.archiveDocumentsDeleted} مستند).`;
            alert(headerRefreshFailed
                ? `${message} تعذر تحديث مؤشرات رأس الموظف؛ يرجى إعادة تحميل الصفحة.`
                : message);
        } catch (error) {
            console.error('Delete failed:', error);
            alert(error.message || 'فشل حذف السجل والأرشيف المرتبط به.');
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
            <EmployeeHeader />
            <Card title="البيانات الوظيفية" actions={
                canEdit ? (
                    <Button onClick={handleSave} variant="primary" size="md" disabled={saving}>
                        {saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}
                    </Button>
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
                            <Button onClick={handleCancelEdit} variant="outline" size="sm" style={{ marginLeft: '0.5rem' }}>
                                إلغاء التعديل
                            </Button>
                        </div>
                    )}
                    <table className={styles.periodsTable}>
                        <thead>
                            <tr>
                                <th>رقم السجل</th>
                                <th>نظام العمل</th>
                                <th>تاريخ البداية</th>
                                <th>تاريخ النهاية</th>
                                <th>المدة</th>
                                <th>الحالة</th>
                                <th>حالة الأرشفة</th>
                                <th>الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            {periods.map((p) => {
                                const is65PercentPeriod = String(p.work_system).trim() === '65%';
                                const archiveDocument = is65PercentPeriod ? getPeriodArchiveDocument(p) : null;
                                const archiveStatus = archiveDocument && ARCHIVE_STATUSES[archiveDocument.status];
                                const canModifyDocument = archiveDocument && canModifyArchiveDocument(archiveDocument);

                                return (
                                    <tr key={p.period_id}>
                                        <td>{p.period_id}</td>
                                        <td>{p.work_system}</td>
                                        <td>{fmt(p.start_date)}</td>
                                        <td>{fmt(p.end_date)}</td>
                                        <td>{durationDays(p.start_date, p.end_date)}</td>
                                        <td>{p.status}</td>
                                        <td>
                                            {is65PercentPeriod ? (
                                                !canArchive ? (
                                                    '—'
                                                ) : archiveStatusLoading ? (
                                                    'جاري التحميل...'
                                                ) : archiveStatusError ? (
                                                    <span className={styles.archiveStatusError}>{archiveStatusError}</span>
                                                ) : archiveDocument ? (
                                                    <span className={`${styles.archiveStatus} ${archiveStatus ? styles[archiveStatus.className] : ''}`}>
                                                        {archiveStatus?.label || archiveDocument.status}
                                                    </span>
                                                ) : (
                                                    <span className={`${styles.archiveStatus} ${styles.archiveStatusEmpty}`}>لا يوجد قرار مرفوع</span>
                                                )
                                            ) : '—'}
                                        </td>
                                        <td>
                                            <div style={{ display: 'flex', gap: '0.375rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                                                {editingPeriodId === p.period_id ? (
                                                    <Button
                                                        onClick={() => handleSave()}
                                                        variant="success"
                                                        size="sm"
                                                        disabled={saving}
                                                    >
                                                        حفظ
                                                    </Button>
                                                ) : (
                                                    <Button
                                                        onClick={() => handleEditPeriod(p)}
                                                        variant="primary"
                                                        size="sm"
                                                        disabled={!canEdit || deletingPeriodId === p.period_id}
                                                    >
                                                        تعديل
                                                    </Button>
                                                )}
                                                <Button
                                                    onClick={() => handleDeletePeriod(p.period_id)}
                                                    variant="danger"
                                                    size="sm"
                                                    disabled={!canEdit || deletingPeriodId === p.period_id}
                                                >
                                                    حذف
                                                </Button>
                                                {canArchive && is65PercentPeriod && !archiveStatusLoading && !archiveStatusError && !archiveDocument && (
                                                    <Button
                                                        type="button"
                                                        variant="primary"
                                                        size="sm"
                                                        onClick={() => setArchiveModal({ period: p, document: null, mode: 'create' })}
                                                    >
                                                        أرشفة القرار
                                                    </Button>
                                                )}
                                                {canArchive && canModifyDocument && (
                                                    <>
                                                        <Button
                                                            type="button"
                                                            variant="primary"
                                                            size="sm"
                                                            onClick={() => setArchiveModal({ period: p, document: archiveDocument, mode: 'append' })}
                                                        >
                                                            رفع ملف آخر
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="secondary"
                                                            size="sm"
                                                            onClick={() => setArchiveModal({ period: p, document: archiveDocument, mode: 'edit' })}
                                                        >
                                                            {archiveDocument.status === 'draft' ? 'تعديل المسودة' : 'تعديل القرار'}
                                                        </Button>
                                                    </>
                                                )}
                                                {canArchive && archiveDocument && (
                                                    <Button
                                                        type="button"
                                                        variant="secondary"
                                                        size="sm"
                                                        onClick={() => printArchiveDocument(archiveDocument.document_id)}
                                                    >
                                                        طباعة
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </Card>
            )}

        {archiveModal && (
            <ArchivePanel
                key={`${archiveModal.mode}-${archiveModal.document?.document_id || archiveModal.period.period_id}`}
                open
                compactUpload
                compactMode={archiveModal.mode}
                existingDocument={archiveModal.document}
                sourceModule="job-details"
                categoryCode="work-system-65"
                sourceRecordId={archiveModal.period.period_id}
                loadOnMount={false}
                onUploaded={loadWorkSystemArchiveDocuments}
                onClose={() => setArchiveModal(null)}
            />
        )}
        </div>
    );
}
