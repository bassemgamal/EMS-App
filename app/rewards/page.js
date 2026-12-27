"use client";
import { useState, useEffect, useCallback, useRef } from 'react';
import { useEmployee } from '@/context/EmployeeContext';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/utils/api';
import { printArchiveDocument } from '@/utils/printArchiveDocument';
import EmployeeHeader from '@/components/EmployeeHeader';
import Card from '@/components/Card';
import FormField from '@/components/FormField';
import Button from '@/components/Button';
import ArchivePanel from '@/components/ArchivePanel';
import styles from './page.module.css';

const REWARDS_API = 'http://localhost:5001/api/details';
const emptyRewardForm = { reward_type: '', reward_date: '', notes: '' };
const emptyPenaltyForm = { penalty_number: '', penalty_type: '', penalty: '', reason: '', penalty_date: '' };
const ARCHIVE_STATUS_LABELS = {
    draft: 'مسودة',
    'pending-review': 'قيد المراجعة',
    rejected: 'مرفوضة',
    approved: 'معتمدة',
    archived: 'مؤرشفة',
    deleted: 'محذوفة'
};
const ARCHIVE_STATUS_COLORS = {
    draft: '#92400e',
    'pending-review': '#1d4ed8',
    rejected: '#b91c1c',
    approved: '#166534',
    archived: '#3730a3',
    deleted: '#475569'
};

export default function RewardsPage() {
    const { activeEmployee } = useEmployee();
    const { user, hasRole } = useAuth();
    const canEdit = hasRole(['ADMIN', 'MANAGER']);
    const canDelete = hasRole(['ADMIN']);
    const canArchive = hasRole(['ARCHIVER', 'MANAGER', 'ADMIN']);
    const canManageArchive = hasRole(['MANAGER', 'ADMIN']);
    const showActions = canDelete || canArchive;
    const showPenaltyActions = canEdit || canDelete || canArchive;
    const [rewardRecords, setRewardRecords] = useState([]);
    const [penaltyRecords, setPenaltyRecords] = useState([]);
    const [rewardTypes, setRewardTypes] = useState([]);
    const [penaltyTypes, setPenaltyTypes] = useState([]);
    const [loading, setLoading] = useState(false);
    const [submittingReward, setSubmittingReward] = useState(false);
    const [submittingPenalty, setSubmittingPenalty] = useState(false);
    const [archiveDocuments, setArchiveDocuments] = useState([]);
    const [archiveStatusLoading, setArchiveStatusLoading] = useState(false);
    const [archiveStatusError, setArchiveStatusError] = useState(null);
    const [archiveModal, setArchiveModal] = useState(null);
    const [deletingRecordKey, setDeletingRecordKey] = useState(null);
    const [editingPenalty, setEditingPenalty] = useState(null);
    const [savingPenaltyEdit, setSavingPenaltyEdit] = useState(false);
    const penaltyEditAnchorRef = useRef(null);
    const [rewardForm, setRewardForm] = useState(emptyRewardForm);
    const [penaltyForm, setPenaltyForm] = useState(emptyPenaltyForm);

    const isFutureDate = (value) => {
        if (!value) return false;
        const d = new Date(value);
        if (isNaN(d.getTime())) return true;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return d > today;
    };

    const fetchRewardTypes = async () => {
        try {
            const res = await apiFetch('http://localhost:5001/api/reference-data/values?category=reward_type');
            const data = await res.json();
            const values = Array.isArray(data) ? data : (data.values || []);
            setRewardTypes(
                values
                    .filter(v => v.is_active === 1 || v.is_active === true || v.is_active === undefined)
                    .map(v => ({ value: v.value, label: v.value }))
            );
        } catch (error) { console.error('Fetch reward types failed:', error); }
    };

    const fetchRewards = async () => {
        if (!activeEmployee) return;
        setLoading(true);
        try {
            const res = await apiFetch(`${REWARDS_API}/${activeEmployee.employee_id}/rewards`);
            const data = await res.json();
            setRewardRecords(Array.isArray(data) ? data : []);
        } catch (error) { console.error('Fetch rewards failed:', error); }
        finally { setLoading(false); }
    };

    const fetchPenaltyTypes = async () => {
        try {
            const res = await apiFetch('http://localhost:5001/api/reference-data/values?category=penalty_type');
            const data = await res.json();
            const values = Array.isArray(data) ? data : (data.values || []);
            setPenaltyTypes(
                values
                    .filter(v => v.is_active === 1 || v.is_active === true || v.is_active === undefined)
                    .map(v => ({ value: v.value, label: v.value }))
            );
        } catch (error) { console.error('Fetch penalty types failed:', error); }
    };

    const fetchPenalties = async () => {
        if (!activeEmployee) return;
        setLoading(true);
        try {
            const res = await apiFetch(`${REWARDS_API}/${activeEmployee.employee_id}/penalties`);
            const data = await res.json();
            setPenaltyRecords(Array.isArray(data) ? data : []);
        } catch (error) { console.error('Fetch penalties failed:', error); }
        finally { setLoading(false); }
    };

    const loadArchiveDocuments = useCallback(async () => {
        const employeeId = activeEmployee?.employee_id;
        if (!employeeId || !canArchive) {
            setArchiveDocuments([]);
            setArchiveStatusLoading(false);
            setArchiveStatusError(null);
            return;
        }

        setArchiveStatusLoading(true);
        setArchiveStatusError(null);
        try {
            const responses = await Promise.all(['reward', 'penalty'].map((categoryCode) => (
                apiFetch(`http://localhost:5001/api/archive/${employeeId}/documents?category_code=${categoryCode}`)
            )));
            const documents = [];
            for (const response of responses) {
                if (!response.ok) {
                    const errorData = await response.json().catch(() => ({}));
                    throw new Error(errorData.message || 'فشل تحميل مستندات الأرشيف');
                }
                const data = await response.json();
                if (!Array.isArray(data) && !Array.isArray(data?.documents)) {
                    throw new Error('استجابة مستندات الأرشيف غير صالحة');
                }
                documents.push(...(Array.isArray(data) ? data : data.documents));
            }
            setArchiveDocuments(documents.filter((document) => (
                ['rewards', 'penalties'].includes(document.source_module)
            )));
        } catch (error) {
            console.error('Failed to load reward and penalty archive documents:', error);
            setArchiveStatusError('تعذر تحميل حالة الأرشفة');
        } finally {
            setArchiveStatusLoading(false);
        }
    }, [activeEmployee?.employee_id, canArchive]);

    useEffect(() => {
        setRewardForm(emptyRewardForm);
        setPenaltyForm(emptyPenaltyForm);
        setSubmittingReward(false);
        setSubmittingPenalty(false);
        if (activeEmployee) {
            fetchRewards();
            fetchPenalties();
            fetchPenaltyTypes();
        }
    }, [activeEmployee]);

    useEffect(() => {
        loadArchiveDocuments();
    }, [loadArchiveDocuments]);

    useEffect(() => {
        if (editingPenalty) {
            penaltyEditAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, [editingPenalty]);

    useEffect(() => { fetchRewardTypes(); }, []);

    const getArchiveDocument = (sourceModule, recordId, categoryCode) => archiveDocuments.find((document) => (
        document.source_module === sourceModule
        && String(document.source_record_id) === String(recordId)
        && document.category_code === categoryCode
    ));

    const canModifyArchiveDocument = (document) => (
        ['draft', 'pending-review', 'rejected'].includes(document.status)
        && (canManageArchive || String(document.created_by) === String(user?.id ?? user?.employee_id))
    );

    const handleAddReward = async (e) => {
        e.preventDefault();
        if (!canEdit) return;
        if (!rewardForm.reward_type) { alert('خطأ: نوع المكافأة مطلوب'); return; }
        if (!rewardForm.reward_date) { alert('خطأ: التاريخ مطلوب'); return; }
        if (isFutureDate(rewardForm.reward_date)) { alert('خطأ: التاريخ لا يمكن أن يكون في المستقبل'); return; }

        setSubmittingReward(true);
        try {
            await apiFetch(`${REWARDS_API}/${activeEmployee.employee_id}/rewards`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(rewardForm)
            });
            setRewardForm(emptyRewardForm);
            alert('تم إضافة المكافأة بنجاح!');
            fetchRewards();
        } catch (error) { console.error('Add reward failed:', error); }
        finally { setSubmittingReward(false); }
    };

    const handleAddPenalty = async (e) => {
        e.preventDefault();
        if (!canEdit) return;
        if (!penaltyForm.penalty) { alert('خطأ: الجزاء الموقع مطلوب'); return; }
        if (!penaltyForm.penalty_number) { alert('خطأ: رقم الجزاء مطلوب'); return; }
        if (!penaltyForm.penalty_type) { alert('خطأ: نوع الجزاء مطلوب'); return; }
        if (!penaltyForm.reason) { alert('خطأ: سبب الجزاء مطلوب'); return; }
        if (!penaltyForm.penalty_date) { alert('خطأ: تاريخ الصادر مطلوب'); return; }
        if (isFutureDate(penaltyForm.penalty_date)) { alert('خطأ: التاريخ لا يمكن أن يكون في المستقبل'); return; }

        setSubmittingPenalty(true);
        try {
            await apiFetch(`${REWARDS_API}/${activeEmployee.employee_id}/penalties`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(penaltyForm)
            });
            setPenaltyForm(emptyPenaltyForm);
            alert('تم إضافة الجزاء بنجاح!');
            fetchPenalties();
        } catch (error) { console.error('Add penalty failed:', error); }
        finally { setSubmittingPenalty(false); }
    };

    const handleDeleteReward = async (id) => {
        if (!canDelete) return;
        if (!confirm('سيتم حذف سجل المكافأة وملفات أرشيفه المرتبطة نهائيًا. هل تريد المتابعة؟')) return;
        setDeletingRecordKey(`reward-${id}`);
        try {
            const response = await apiFetch(`${REWARDS_API}/${activeEmployee.employee_id}/rewards/${id}`, { method: 'DELETE' });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                alert(result.message || 'فشل حذف سجل المكافأة');
                return;
            }
            alert(result.cleanupPending
                ? 'تم حذف السجل والأرشيف، لكن تعذر تنظيف بعض الملفات؛ يرجى مراجعة مسؤول النظام.'
                : 'تم حذف سجل المكافأة وملفات الأرشيف المرتبطة به.');
            await Promise.all([fetchRewards(), loadArchiveDocuments()]);
        } catch (error) {
            console.error('Delete reward failed:', error);
            alert(`فشل حذف سجل المكافأة: ${error.message}`);
        } finally {
            setDeletingRecordKey(null);
        }
    };

    const handleDeletePenalty = async (id) => {
        if (!canDelete) return;
        if (!confirm('سيتم حذف سجل الجزاء وملفات أرشيفه المرتبطة نهائيًا. هل تريد المتابعة؟')) return;
        setDeletingRecordKey(`penalty-${id}`);
        try {
            const response = await apiFetch(`${REWARDS_API}/${activeEmployee.employee_id}/penalties/${id}`, { method: 'DELETE' });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                alert(result.message || 'فشل حذف سجل الجزاء');
                return;
            }
            alert(result.cleanupPending
                ? 'تم حذف السجل والأرشيف، لكن تعذر تنظيف بعض الملفات؛ يرجى مراجعة مسؤول النظام.'
                : 'تم حذف سجل الجزاء وملفات الأرشيف المرتبطة به.');
            await Promise.all([fetchPenalties(), loadArchiveDocuments()]);
        } catch (error) {
            console.error('Delete penalty failed:', error);
            alert(`فشل حذف سجل الجزاء: ${error.message}`);
        } finally {
            setDeletingRecordKey(null);
        }
    };

    const handleEditPenalty = (record) => {
        setEditingPenalty({
            id: record.penalty_id,
            data: {
                penalty_number: record.penalty_number || '',
                penalty_type: record.penalty_type || '',
                penalty: record.penalty || '',
                reason: record.reason || '',
                penalty_date: record.penalty_date ? String(record.penalty_date).slice(0, 10) : ''
            }
        });
    };

    const handleSavePenaltyEdit = async (e) => {
        e.preventDefault();
        if (!canEdit || !editingPenalty) return;
        const { penalty_number, penalty_type, penalty, reason, penalty_date } = editingPenalty.data;
        if (!penalty) { alert('خطأ: الجزاء الموقع مطلوب'); return; }
        if (!penalty_number) { alert('خطأ: رقم الجزاء مطلوب'); return; }
        if (!penalty_type) { alert('خطأ: نوع الجزاء مطلوب'); return; }
        if (!reason) { alert('خطأ: سبب الجزاء مطلوب'); return; }
        if (!penalty_date) { alert('خطأ: تاريخ الصادر مطلوب'); return; }
        if (isFutureDate(penalty_date)) { alert('خطأ: التاريخ لا يمكن أن يكون في المستقبل'); return; }

        setSavingPenaltyEdit(true);
        try {
            const response = await apiFetch(
                `${REWARDS_API}/${activeEmployee.employee_id}/penalties/${editingPenalty.id}`,
                {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(editingPenalty.data)
                }
            );
            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                alert(result.message || 'فشل تعديل سجل الجزاء');
                return;
            }
            setEditingPenalty(null);
            alert('تم تعديل سجل الجزاء بنجاح');
            await Promise.all([fetchPenalties(), loadArchiveDocuments()]);
        } catch (error) {
            console.error('Update penalty failed:', error);
            alert(`فشل تعديل سجل الجزاء: ${error.message}`);
        } finally {
            setSavingPenaltyEdit(false);
        }
    };

    if (!activeEmployee) return <div className={styles.container}><p>برجاء اختيار موظف أولاً.</p></div>;

    return (
        <div className={styles.container}>
            <EmployeeHeader />

<Card title="المكافآت" actions={
    canEdit ? (
        <Button type="submit" variant="primary" size="sm" disabled={submittingReward} form="rewards-form" style={{ width: '100%', gridColumn: '1 / -1' }}>
            {submittingReward ? 'جاري الإضافة...' : 'إضافة مكافأة'}
        </Button>
    ) : (
        <p className={styles.readonlyNote}>وضع العرض فقط</p>
    )
}>
    <form id="rewards-form" onSubmit={handleAddReward} className={styles.formGrid}>
                    <FormField
                        disabled={!canEdit}
                        label="نوع المكافأة"
                        type="select"
                        options={rewardTypes}
                        value={rewardForm.reward_type}
                        onChange={(e) => setRewardForm({ ...rewardForm, reward_type: e.target.value })}
                        required
                    />
                    <FormField
                        disabled={!canEdit}
                        label="التاريخ"
                        type="date"
                        value={rewardForm.reward_date}
                        onChange={(e) => setRewardForm({ ...rewardForm, reward_date: e.target.value })}
                        required
                    />
                    <FormField
                        disabled={!canEdit}
                        label="ملاحظات"
                        type="textarea"
                        value={rewardForm.notes}
                        onChange={(e) => setRewardForm({ ...rewardForm, notes: e.target.value })}
                    />
                </form>

                {loading ? <p>جاري التحميل...</p> : (
                    <div className={styles.tableWrapper}>
                    <table className={`${styles.table} ${styles.rewardTable} ${
                        canArchive && showActions
                            ? styles.rewardFull
                            : canArchive
                                ? styles.rewardArchiveOnly
                                : showActions
                                    ? styles.rewardActionsOnly
                                    : styles.rewardBasic
                    }`}>
                        <thead>
                            <tr>
                                <th>معرّف السجل</th>
                                <th>النوع</th>
                                <th>التاريخ</th>
                                <th>الملاحظات</th>
                                {canArchive && <th>حالة الأرشفة</th>}
                                {showActions && <th>الإجراءات</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {rewardRecords.length > 0 ? rewardRecords.map((rec) => {
                                const archiveDocument = canArchive
                                    ? getArchiveDocument('rewards', rec.reward_id, 'reward')
                                    : null;
                                const canModifyDocument = archiveDocument && canModifyArchiveDocument(archiveDocument);

                                return (
                                    <tr key={rec.reward_id}>
                                        <td>{rec.reward_id}</td>
                                        <td>{rec.reward_type}</td>
                                        <td>{new Date(rec.reward_date).toLocaleDateString('ar-EG')}</td>
                                        <td>{rec.notes || '-'}</td>
                                        {canArchive && (
                                            <td>
                                                {archiveStatusLoading ? (
                                                    'جاري التحميل...'
                                                ) : archiveStatusError ? (
                                                    <span style={{ color: 'var(--danger)' }}>{archiveStatusError}</span>
                                                ) : archiveDocument ? (
                                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.25rem' }}>
                                                        <span style={{ color: ARCHIVE_STATUS_COLORS[archiveDocument.status] || '#64748b', background: '#f1f5f9', borderRadius: '999px', padding: '0.25rem 0.65rem', fontSize: '0.75rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
                                                            {ARCHIVE_STATUS_LABELS[archiveDocument.status] || archiveDocument.status}
                                                        </span>
                                                        <small style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                                            رقم الأرشيف: {archiveDocument.archive_number || `REWARD-${rec.reward_id}`}
                                                        </small>
                                                    </div>
                                                ) : (
                                                    <span style={{ color: 'var(--text-muted)' }}>لا توجد مكافأة مؤرشفة</span>
                                                )}
                                            </td>
                                        )}
                                        {showActions && (
                                            <td>
                                                <div style={{ display: 'flex', gap: '0.375rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                                                    {canDelete && (
                                                        <Button
                                                            type="button"
                                                            variant="danger"
                                                            size="sm"
                                                            onClick={() => handleDeleteReward(rec.reward_id)}
                                                            disabled={deletingRecordKey === `reward-${rec.reward_id}`}
                                                        >
                                                            {deletingRecordKey === `reward-${rec.reward_id}` ? 'جاري الحذف...' : 'حذف'}
                                                        </Button>
                                                    )}
                                                    {canArchive && !archiveStatusLoading && !archiveStatusError && !archiveDocument && (
                                                        <Button
                                                            type="button"
                                                            variant="primary"
                                                            size="sm"
                                                            onClick={() => setArchiveModal({ sourceModule: 'rewards', sourceRecordId: rec.reward_id, categoryCode: 'reward', document: null, mode: 'create' })}
                                                        >
                                                            أرشفة المكافأة
                                                        </Button>
                                                    )}
                                                    {canArchive && canModifyDocument && (
                                                        <>
                                                            <Button
                                                                type="button"
                                                                variant="primary"
                                                                size="sm"
                                                                onClick={() => setArchiveModal({ sourceModule: 'rewards', sourceRecordId: rec.reward_id, categoryCode: 'reward', document: archiveDocument, mode: 'append' })}
                                                            >
                                                                رفع ملف آخر
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                size="sm"
                                                                onClick={() => setArchiveModal({ sourceModule: 'rewards', sourceRecordId: rec.reward_id, categoryCode: 'reward', document: archiveDocument, mode: 'edit' })}
                                                            >
                                                                تعديل المسودة
                                                            </Button>
                                                        </>
                                                    )}
                                                    {canArchive && archiveDocument && archiveDocument.status !== 'deleted' && (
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
                                        )}
                                    </tr>
                                );
                            }) : (
                                <tr><td colSpan={4 + Number(canArchive) + Number(showActions)} className={styles.noData}>لا يوجد سجلات</td></tr>
                            )}
                        </tbody>
                    </table>
                    </div>
                )}
            </Card>

            {editingPenalty && (
                <div ref={penaltyEditAnchorRef}>
                    <Card title={`تعديل سجل الجزاء رقم ${editingPenalty.id}`}>
                        <form onSubmit={handleSavePenaltyEdit} className={styles.formGrid}>
                            <FormField
                                disabled={savingPenaltyEdit}
                                label="الجزاء الموقع"
                                type="text"
                                value={editingPenalty.data.penalty}
                                onChange={(e) => setEditingPenalty({
                                    ...editingPenalty,
                                    data: { ...editingPenalty.data, penalty: e.target.value }
                                })}
                                required
                            />
                            <FormField
                                disabled={savingPenaltyEdit}
                                label="رقم الجزاء"
                                type="text"
                                value={editingPenalty.data.penalty_number}
                                onChange={(e) => setEditingPenalty({
                                    ...editingPenalty,
                                    data: { ...editingPenalty.data, penalty_number: e.target.value }
                                })}
                                required
                            />
                            <FormField
                                disabled={savingPenaltyEdit}
                                label="نوع الجزاء"
                                type="select"
                                options={penaltyTypes.some((type) => type.value === editingPenalty.data.penalty_type)
                                    ? penaltyTypes
                                    : [{ value: editingPenalty.data.penalty_type, label: editingPenalty.data.penalty_type }, ...penaltyTypes]}
                                value={editingPenalty.data.penalty_type}
                                onChange={(e) => setEditingPenalty({
                                    ...editingPenalty,
                                    data: { ...editingPenalty.data, penalty_type: e.target.value }
                                })}
                                required
                            />
                            <FormField
                                disabled={savingPenaltyEdit}
                                label="سبب الجزاء"
                                type="textarea"
                                value={editingPenalty.data.reason}
                                onChange={(e) => setEditingPenalty({
                                    ...editingPenalty,
                                    data: { ...editingPenalty.data, reason: e.target.value }
                                })}
                                required
                            />
                            <FormField
                                disabled={savingPenaltyEdit}
                                label="تاريخ الصادر"
                                type="date"
                                value={editingPenalty.data.penalty_date}
                                onChange={(e) => setEditingPenalty({
                                    ...editingPenalty,
                                    data: { ...editingPenalty.data, penalty_date: e.target.value }
                                })}
                                required
                            />
                            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
                                <Button type="submit" variant="primary" size="md" disabled={savingPenaltyEdit}>
                                    {savingPenaltyEdit ? 'جاري الحفظ...' : 'حفظ التعديل'}
                                </Button>
                                <Button type="button" variant="secondary" size="md" disabled={savingPenaltyEdit} onClick={() => setEditingPenalty(null)}>
                                    إلغاء
                                </Button>
                            </div>
                        </form>
                    </Card>
                </div>
            )}

            <Card title="الجزاءات">
                <form onSubmit={handleAddPenalty} className={styles.formGrid}>
                    <FormField
                        disabled={!canEdit}
                        label="الجزاء الموقع"
                        type="text"
                        value={penaltyForm.penalty}
                        onChange={(e) => setPenaltyForm({ ...penaltyForm, penalty: e.target.value })}
                        required
                    />
                    <FormField
                        disabled={!canEdit}
                        label="رقم الجزاء"
                        type="text"
                        value={penaltyForm.penalty_number}
                        onChange={(e) => setPenaltyForm({ ...penaltyForm, penalty_number: e.target.value })}
                        required
                    />
                    <FormField
                        disabled={!canEdit}
                        label="نوع الجزاء"
                        type="select"
                        options={penaltyTypes}
                        value={penaltyForm.penalty_type}
                        onChange={(e) => setPenaltyForm({ ...penaltyForm, penalty_type: e.target.value })}
                        required
                    />
                    <FormField
                        disabled={!canEdit}
                        label="سبب الجزاء"
                        type="textarea"
                        value={penaltyForm.reason}
                        onChange={(e) => setPenaltyForm({ ...penaltyForm, reason: e.target.value })}
                        required
                    />
                    <FormField
                        disabled={!canEdit}
                        label="تاريخ الصادر"
                        type="date"
                        value={penaltyForm.penalty_date}
                        onChange={(e) => setPenaltyForm({ ...penaltyForm, penalty_date: e.target.value })}
                        required
                    />
                </form>

                {loading ? <p>جاري التحميل...</p> : (
                    <div className={styles.tableWrapper}>
                    <table className={`${styles.table} ${styles.penaltyTable} ${
                        canArchive && showPenaltyActions
                            ? styles.penaltyFull
                            : canArchive
                                ? styles.penaltyArchiveOnly
                                : showPenaltyActions
                                    ? styles.penaltyActionsOnly
                                    : styles.penaltyBasic
                    }`}>
                        <thead>
                            <tr>
                                <th>معرّف السجل</th>
                                <th>رقم الجزاء</th>
                                <th>نوع الجزاء</th>
                                <th>الجزاء</th>
                                <th>السبب</th>
                                <th>التاريخ</th>
                                {canArchive && <th>حالة الأرشفة</th>}
                                {showPenaltyActions && <th>الإجراءات</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {penaltyRecords.length > 0 ? penaltyRecords.map((rec) => {
                                const archiveDocument = canArchive
                                    ? getArchiveDocument('penalties', rec.penalty_id, 'penalty')
                                    : null;
                                const canModifyDocument = archiveDocument && canModifyArchiveDocument(archiveDocument);

                                return (
                                    <tr key={rec.penalty_id}>
                                        <td>{rec.penalty_id}</td>
                                        <td>{rec.penalty_number || '-'}</td>
                                        <td>{rec.penalty_type || '-'}</td>
                                        <td>{rec.penalty}</td>
                                        <td>{rec.reason}</td>
                                        <td>{new Date(rec.penalty_date).toLocaleDateString('ar-EG')}</td>
                                        {canArchive && (
                                            <td>
                                                {archiveStatusLoading ? (
                                                    'جاري التحميل...'
                                                ) : archiveStatusError ? (
                                                    <span style={{ color: 'var(--danger)' }}>{archiveStatusError}</span>
                                                ) : archiveDocument ? (
                                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.25rem' }}>
                                                        <span style={{ color: ARCHIVE_STATUS_COLORS[archiveDocument.status] || '#64748b', background: '#f1f5f9', borderRadius: '999px', padding: '0.25rem 0.65rem', fontSize: '0.75rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
                                                            {ARCHIVE_STATUS_LABELS[archiveDocument.status] || archiveDocument.status}
                                                        </span>
                                                        <small style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                                            رقم الأرشيف: {archiveDocument.archive_number || `PENALTY-${rec.penalty_id}`}
                                                        </small>
                                                    </div>
                                                ) : (
                                                    <span style={{ color: 'var(--text-muted)' }}>لا يوجد جزاء مؤرشف</span>
                                                )}
                                            </td>
                                        )}
                                        {showPenaltyActions && (
                                            <td>
                                                <div style={{ display: 'flex', gap: '0.375rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                                                    {canEdit && (
                                                        <Button
                                                            type="button"
                                                            variant="secondary"
                                                            size="sm"
                                                            onClick={() => handleEditPenalty(rec)}
                                                            disabled={savingPenaltyEdit}
                                                        >
                                                            تعديل
                                                        </Button>
                                                    )}
                                                    {canDelete && (
                                                        <Button
                                                            type="button"
                                                            variant="danger"
                                                            size="sm"
                                                            onClick={() => handleDeletePenalty(rec.penalty_id)}
                                                            disabled={deletingRecordKey === `penalty-${rec.penalty_id}`}
                                                        >
                                                            {deletingRecordKey === `penalty-${rec.penalty_id}` ? 'جاري الحذف...' : 'حذف'}
                                                        </Button>
                                                    )}
                                                    {canArchive && !archiveStatusLoading && !archiveStatusError && !archiveDocument && (
                                                        <Button
                                                            type="button"
                                                            variant="primary"
                                                            size="sm"
                                                            onClick={() => setArchiveModal({ sourceModule: 'penalties', sourceRecordId: rec.penalty_id, categoryCode: 'penalty', document: null, mode: 'create' })}
                                                        >
                                                            أرشفة الجزاء
                                                        </Button>
                                                    )}
                                                    {canArchive && canModifyDocument && (
                                                        <>
                                                            <Button
                                                                type="button"
                                                                variant="primary"
                                                                size="sm"
                                                                onClick={() => setArchiveModal({ sourceModule: 'penalties', sourceRecordId: rec.penalty_id, categoryCode: 'penalty', document: archiveDocument, mode: 'append' })}
                                                            >
                                                                رفع ملف آخر
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                size="sm"
                                                                onClick={() => setArchiveModal({ sourceModule: 'penalties', sourceRecordId: rec.penalty_id, categoryCode: 'penalty', document: archiveDocument, mode: 'edit' })}
                                                            >
                                                                تعديل المسودة
                                                            </Button>
                                                        </>
                                                    )}
                                                    {canArchive && archiveDocument && archiveDocument.status !== 'deleted' && (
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
                                        )}
                                    </tr>
                                );
                            }) : (
                                <tr><td colSpan={6 + Number(canArchive) + Number(showPenaltyActions)} className={styles.noData}>لا يوجد سجلات</td></tr>
                            )}
                        </tbody>
                    </table>
                    </div>
                )}
            </Card>

        {archiveModal && (
            <ArchivePanel
                key={`${archiveModal.sourceModule}-${archiveModal.mode}-${archiveModal.document?.document_id || archiveModal.sourceRecordId}`}
                open
                compactUpload
                compactMode={archiveModal.mode}
                existingDocument={archiveModal.document}
                sourceModule={archiveModal.sourceModule}
                categoryCode={archiveModal.categoryCode}
                sourceRecordId={archiveModal.sourceRecordId}
                loadOnMount={false}
                onUploaded={loadArchiveDocuments}
                onClose={() => setArchiveModal(null)}
            />
        )}
        </div>
    );
}
