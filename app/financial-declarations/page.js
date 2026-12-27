"use client";
import { useCallback, useEffect, useRef, useState } from 'react';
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

const API_ROOT = 'http://localhost:5001/api/details';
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
const emptyForm = {
    declaration_year: '',
    declaration_number: '',
    declaration_date: '',
    declaration_status: '',
    notes: ''
};

const DECLARATION_TRIGGER_GRADES = new Set([
    'الثالثة (ج)',
    'الثالثة (ب)',
    'الثالثة (أ)',
    'الثانية (ب)',
    'الثانية (أ)',
    'الأولى (ب)',
    'الأولى (أ)',
    'مدير عام',
    'العالية',
    'الممتازة'
]);

const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return isNaN(date.getTime()) ? '' : date.toISOString().split('T')[0];
};

const addYears = (dateStr, years) => {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return null;
    date.setFullYear(date.getFullYear() + years);
    return date;
};

const formatDateDisplay = (date) => {
    if (!(date instanceof Date) || isNaN(date.getTime())) return '---';
    return date.toLocaleDateString('ar-EG');
};

export default function FinancialDeclarationsPage() {
    const { activeEmployee } = useEmployee();
    const { user, hasRole } = useAuth();
    const canEdit = hasRole(['ADMIN', 'MANAGER']);
    const canDelete = hasRole(['ADMIN']);
    const canArchive = hasRole(['ARCHIVER', 'MANAGER', 'ADMIN']);
    const canManageArchive = hasRole(['MANAGER', 'ADMIN']);
    const showActions = canEdit || canDelete || canArchive;
    const [records, setRecords] = useState([]);
    const [gradeData, setGradeData] = useState(null);
    const [gradeHistory, setGradeHistory] = useState([]);
    const [formData, setFormData] = useState(emptyForm);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [archiveDocuments, setArchiveDocuments] = useState([]);
    const [archiveStatusLoading, setArchiveStatusLoading] = useState(false);
    const [archiveStatusError, setArchiveStatusError] = useState(null);
    const [archiveModal, setArchiveModal] = useState(null);
    const [deletingDeclarationId, setDeletingDeclarationId] = useState(null);
    const [editingDeclarationId, setEditingDeclarationId] = useState(null);
    const declarationFormRef = useRef(null);

    const fetchGradeData = async () => {
        if (!activeEmployee) return;
        try {
            const [gradeRes, historyRes] = await Promise.all([
                apiFetch(`${API_ROOT}/${activeEmployee.employee_id}/grades`),
                apiFetch(`${API_ROOT}/${activeEmployee.employee_id}/grade-history`)
            ]);
            if (!gradeRes.ok) {
                setGradeData(null);
                setGradeHistory([]);
                return;
            }
            const grade = await gradeRes.json();
            const history = historyRes.ok ? await historyRes.json() : [];
            setGradeData(grade || null);
            setGradeHistory(Array.isArray(history) ? history : []);
        } catch (error) {
            setGradeData(null);
            setGradeHistory([]);
            console.error('Fetch grade data failed:', error);
        }
    };

    const fetchRecords = async () => {
        if (!activeEmployee) return;
        setLoading(true);
        try {
            const res = await apiFetch(`${API_ROOT}/${activeEmployee.employee_id}/financial-declarations`);
            const data = await res.json();
            setRecords(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error('Fetch financial declarations failed:', error);
        } finally {
            setLoading(false);
        }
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
            const response = await apiFetch(
                `http://localhost:5001/api/archive/${employeeId}/documents?category_code=financial-declaration`
            );
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.message || 'فشل تحميل مستندات الأرشيف');
            }
            const data = await response.json();
            if (!Array.isArray(data) && !Array.isArray(data?.documents)) {
                throw new Error('استجابة مستندات الأرشيف غير صالحة');
            }
            const documents = Array.isArray(data) ? data : data.documents;
            setArchiveDocuments(documents.filter((document) => (
                document.source_module === 'financial-declarations'
            )));
        } catch (error) {
            console.error('Failed to load financial declaration archive documents:', error);
            setArchiveStatusError('تعذر تحميل حالة الأرشفة');
        } finally {
            setArchiveStatusLoading(false);
        }
    }, [activeEmployee?.employee_id, canArchive]);

    useEffect(() => {
        setFormData(emptyForm);
        setEditingDeclarationId(null);
        fetchRecords();
        fetchGradeData();
    }, [activeEmployee]);

    useEffect(() => {
        if (editingDeclarationId !== null) {
            declarationFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, [editingDeclarationId]);

    useEffect(() => {
        loadArchiveDocuments();
    }, [loadArchiveDocuments]);

    const getArchiveDocument = (recordId) => archiveDocuments.find((document) => (
        document.source_module === 'financial-declarations'
        && String(document.source_record_id) === String(recordId)
        && document.category_code === 'financial-declaration'
    ));

    const canModifyArchiveDocument = (document) => (
        ['draft', 'pending-review', 'rejected'].includes(document.status)
        && (canManageArchive || String(document.created_by) === String(user?.id ?? user?.employee_id))
    );

    const handleEditDeclaration = (record) => {
        setEditingDeclarationId(record.declaration_id);
        setFormData({
            declaration_year: String(record.declaration_year ?? ''),
            declaration_number: record.declaration_number || '',
            declaration_date: formatDate(record.declaration_date),
            declaration_status: record.declaration_status || '',
            notes: record.notes || ''
        });
    };

    const handleCancelEdit = () => {
        setEditingDeclarationId(null);
        setFormData(emptyForm);
    };

    const handleSave = async (event) => {
        event.preventDefault();
        if (!canEdit) return;
        if (!formData.declaration_year) { alert('سنة الإقرار مطلوبة'); return; }
        if (!formData.declaration_number) { alert('رقم الإقرار مطلوب'); return; }
        if (!formData.declaration_date) { alert('تاريخ الإقرار مطلوب'); return; }
        if (!formData.declaration_status) { alert('حالة الإقرار مطلوبة'); return; }

        setSaving(true);
        try {
            const isEditing = editingDeclarationId !== null;
            const endpoint = `${API_ROOT}/${activeEmployee.employee_id}/financial-declarations${isEditing ? `/${editingDeclarationId}` : ''}`;
            const res = await apiFetch(endpoint, {
                method: isEditing ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...formData,
                    notes: formData.notes.trim() || null
                })
            });
            const result = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(result.message || (isEditing ? 'فشل تعديل الإقرار' : 'فشل حفظ الإقرار'));
            setFormData(emptyForm);
            setEditingDeclarationId(null);
            await fetchRecords();
            alert(isEditing ? 'تم تعديل الإقرار بنجاح' : 'تم إضافة الإقرار بنجاح!');
        } catch (error) {
            console.error('Save financial declaration failed:', error);
            alert(error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id) => {
        if (!canDelete) return;
        if (!confirm('سيتم حذف الإقرار وملفات أرشيفه المرتبطة نهائيًا. هل تريد المتابعة؟')) return;
        setDeletingDeclarationId(id);
        try {
            const response = await apiFetch(`${API_ROOT}/${activeEmployee.employee_id}/financial-declarations/${id}`, {
                method: 'DELETE'
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                alert(result.message || 'فشل حذف الإقرار');
                return;
            }
            alert(result.cleanupPending
                ? 'تم حذف الإقرار والأرشيف، لكن تعذر تنظيف بعض الملفات؛ يرجى مراجعة مسؤول النظام.'
                : 'تم حذف الإقرار وملفات الأرشيف المرتبطة به.');
            await Promise.all([fetchRecords(), loadArchiveDocuments()]);
        } catch (error) {
            console.error('Delete financial declaration failed:', error);
            alert(`فشل حذف الإقرار: ${error.message}`);
        } finally {
            setDeletingDeclarationId(null);
        }
    };

    if (!activeEmployee) return <div className={styles.container}><p>برجاء اختيار موظف أولاً.</p></div>;

    const currentGrade = gradeData?.current_grade || '';
    const appointedGrade = gradeData?.appointed_grade || '';
    const thirdGradeHistory = gradeHistory
        .filter((record) => record.to_grade === 'الثالثة (ج)' && record.promotion_date)
        .sort((first, second) => new Date(first.promotion_date) - new Date(second.promotion_date))[0] || null;
    const thirdGradeDate = gradeData?.third_grade_date
        ? formatDate(gradeData.third_grade_date)
        : thirdGradeHistory?.promotion_date
            ? formatDate(thirdGradeHistory.promotion_date)
            : appointedGrade === 'الثالثة (ج)' && gradeData?.appointed_grade_date
                ? formatDate(gradeData.appointed_grade_date)
                : '';
    const reachedThroughCurrentGrade = DECLARATION_TRIGGER_GRADES.has(currentGrade);
    const appointedAtTriggerGrade = DECLARATION_TRIGGER_GRADES.has(appointedGrade);
    const hasDirectThirdGradeRecord = Boolean(thirdGradeDate);
    const isRequired = reachedThroughCurrentGrade || appointedAtTriggerGrade || hasDirectThirdGradeRecord;

    const submittedDeclaration = records
        .filter((record) => record.declaration_status === 'مقدم' && record.declaration_date)
        .sort((first, second) => new Date(second.declaration_date) - new Date(first.declaration_date))[0] || null;
    const nextDeclarationDueDate = submittedDeclaration
        ? addYears(submittedDeclaration.declaration_date, 6)
        : null;
    const declarationIsDue = Boolean(nextDeclarationDueDate && new Date() >= nextDeclarationDueDate);
    const currentStatus = isRequired
        ? (submittedDeclaration
            ? (declarationIsDue ? 'حان موعد تقديم الإقرار الجديد' : 'تم تقديم الإقرار، والموعد القادم قادم')
            : 'ملزم بتقديم الإقرار ولم يتم التسجيل')
        : 'غير ملزم بتقديم الإقرار';
    const isCompliant = !isRequired || (Boolean(submittedDeclaration) && !declarationIsDue);

    const requirementReason = reachedThroughCurrentGrade
        ? `الدرجة الحالية (${currentGrade}) تتطلب تقديم الإقرار`
        : appointedAtTriggerGrade
            ? `تم تعيين الموظف على درجة ملزمة (${appointedGrade})`
            : hasDirectThirdGradeRecord
                ? `للموظف تاريخ وصول مسجل للدرجة الثالثة`
                : 'الدرجة الحالية دون الدرجة الثالثة (ج)';

    return (
        <div className={styles.container}>
            <EmployeeHeader />

            <Card title="موقف الموظف من تقديم إقرار الذمة المالية">
                <div className={`${styles.statusCard} ${isCompliant ? styles.notRequired : styles.required}`}>
                    <div className={styles.statusIcon}>{isCompliant ? '✓' : (declarationIsDue ? '!' : '!')}</div>
                    <div>
                        <h3 className={styles.statusTitle}>{currentStatus}</h3>
                        <p className={styles.statusReason}>{requirementReason}</p>
                        {isRequired && submittedDeclaration && (
                            <p className={styles.statusDetail}>
                                آخر إقرار مقدم: سنة {submittedDeclaration.declaration_year}، رقم {submittedDeclaration.declaration_number}، بتاريخ {formatDateDisplay(new Date(submittedDeclaration.declaration_date))}
                            </p>
                        )}
                        {isRequired && nextDeclarationDueDate && (
                            <p className={styles.statusDetail}>
                                موعد الإقرار التالي بعد ست سنوات: <strong>{formatDateDisplay(nextDeclarationDueDate)}</strong>
                            </p>
                        )}
                    </div>
                </div>
                <div className={styles.statusDetails}>
                    <span>الدرجة المعين عليها: <strong>{appointedGrade || 'غير مسجلة'}</strong></span>
                    <span>الدرجة الحالية: <strong>{currentGrade || 'غير مسجلة'}</strong></span>
                    {thirdGradeDate && (
                        <span>تاريخ الدرجة الثالثة: <strong>{new Date(thirdGradeDate).toLocaleDateString('ar-EG')}</strong></span>
                    )}
                </div>
            </Card>

            <div ref={declarationFormRef}>
                <Card
                    title={editingDeclarationId === null ? 'إضافة إقرار ذمة مالية' : 'تعديل إقرار الذمة المالية'}
                    actions={canEdit ? (
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <Button type="submit" variant="primary" size="md" disabled={saving} form="financial-declaration-form">
                                {saving ? 'جاري الحفظ...' : editingDeclarationId === null ? 'إضافة الإقرار' : 'حفظ التعديل'}
                            </Button>
                            {editingDeclarationId !== null && (
                                <Button type="button" variant="secondary" size="md" disabled={saving} onClick={handleCancelEdit}>
                                    إلغاء التعديل
                                </Button>
                            )}
                        </div>
                    ) : (
                        <p className={styles.readonlyNote}>وضع العرض فقط</p>
                    )}
                >
                    <form id="financial-declaration-form" onSubmit={handleSave} className={styles.grid}>
                        <FormField
                            disabled={!canEdit || saving}
                            label="السنة"
                            type="number"
                            value={formData.declaration_year}
                            onChange={(event) => setFormData({ ...formData, declaration_year: event.target.value })}
                            required
                        />
                        <FormField
                            disabled={!canEdit || saving}
                            label="رقم الإقرار"
                            value={formData.declaration_number}
                            onChange={(event) => setFormData({ ...formData, declaration_number: event.target.value })}
                            required
                        />
                        <FormField
                            disabled={!canEdit || saving}
                            label="تاريخ الإقرار"
                            type="date"
                            value={formData.declaration_date}
                            onChange={(event) => setFormData({ ...formData, declaration_date: event.target.value })}
                            required
                        />
                        <FormField
                            disabled={!canEdit || saving}
                            label="حالة الإقرار"
                            type="select"
                            value={formData.declaration_status}
                            onChange={(event) => setFormData({ ...formData, declaration_status: event.target.value })}
                            options={[
                                { value: 'مقدم', label: 'مقدم' },
                                { value: 'غير مقدم', label: 'غير مقدم' },
                                { value: 'قيد المراجعة', label: 'قيد المراجعة' }
                            ]}
                            required
                        />
                        <div className={styles.fullWidth}>
                            <FormField
                                disabled={!canEdit || saving}
                                label="الملاحظات"
                                type="textarea"
                                value={formData.notes}
                                onChange={(event) => setFormData({ ...formData, notes: event.target.value })}
                            />
                        </div>
                        {!canEdit && <p className={styles.readonlyNote}>وضع العرض فقط</p>}
                    </form>
                </Card>
            </div>

            <Card title="سجل إقرارات الذمة المالية">
                {loading ? <p>جاري التحميل...</p> : (
                    <div className={styles.tableResponsive}>
                        <table className={`${styles.table} ${
                            canArchive && showActions
                                ? styles.tableFull
                                : canArchive
                                    ? styles.tableArchiveOnly
                                    : showActions
                                        ? styles.tableActionsOnly
                                        : styles.tableBasic
                        }`}>
                            <thead>
                                <tr>
                                    <th>معرّف السجل</th>
                                    <th>السنة</th>
                                    <th>رقم الإقرار</th>
                                    <th>تاريخ الإقرار</th>
                                    <th>الحالة</th>
                                    <th>الملاحظات</th>
                                    {canArchive && <th>حالة الأرشفة</th>}
                                    {showActions && <th>الإجراءات</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {records.length > 0 ? records.map((record) => {
                                    const archiveDocument = canArchive ? getArchiveDocument(record.declaration_id) : null;
                                    const canModifyDocument = archiveDocument && canModifyArchiveDocument(archiveDocument);

                                    return (
                                        <tr key={record.declaration_id}>
                                            <td>{record.declaration_id}</td>
                                            <td>{record.declaration_year}</td>
                                            <td>{record.declaration_number}</td>
                                            <td>{record.declaration_date ? new Date(record.declaration_date).toLocaleDateString('ar-EG') : '-'}</td>
                                            <td>{record.declaration_status}</td>
                                            <td>{record.notes || '-'}</td>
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
                                                                رقم الأرشيف: {archiveDocument.archive_number || `FINDECL-${record.declaration_id}`}
                                                            </small>
                                                        </div>
                                                    ) : (
                                                        <span style={{ color: 'var(--text-muted)' }}>لا يوجد إقرار مؤرشف</span>
                                                    )}
                                                </td>
                                            )}
                                            {showActions && (
                                                <td>
                                                    <div style={{ display: 'flex', gap: '0.375rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                                                        {canEdit && (
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                size="sm"
                                                                onClick={() => handleEditDeclaration(record)}
                                                                disabled={saving}
                                                            >
                                                                تعديل الإقرار
                                                            </Button>
                                                        )}
                                                        {canDelete && (
                                                            <Button
                                                                type="button"
                                                                variant="danger"
                                                                size="sm"
                                                                onClick={() => handleDelete(record.declaration_id)}
                                                                disabled={deletingDeclarationId === record.declaration_id}
                                                            >
                                                                {deletingDeclarationId === record.declaration_id ? 'جاري الحذف...' : 'حذف'}
                                                            </Button>
                                                        )}
                                                        {canArchive && !archiveStatusLoading && !archiveStatusError && !archiveDocument && (
                                                            <Button
                                                                type="button"
                                                                variant="primary"
                                                                size="sm"
                                                                onClick={() => setArchiveModal({ sourceRecordId: record.declaration_id, document: null, mode: 'create' })}
                                                            >
                                                                أرشفة الإقرار
                                                            </Button>
                                                        )}
                                                        {canArchive && canModifyDocument && (
                                                            <>
                                                                <Button
                                                                    type="button"
                                                                    variant="primary"
                                                                    size="sm"
                                                                    onClick={() => setArchiveModal({ sourceRecordId: record.declaration_id, document: archiveDocument, mode: 'append' })}
                                                                >
                                                                    رفع ملف آخر
                                                                </Button>
                                                                <Button
                                                                    type="button"
                                                                    variant="secondary"
                                                                    size="sm"
                                                                    onClick={() => setArchiveModal({ sourceRecordId: record.declaration_id, document: archiveDocument, mode: 'edit' })}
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
                                    <tr>
                                        <td colSpan={6 + Number(canArchive) + Number(showActions)} className={styles.noData}>لا توجد إقرارات مسجلة</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>

        {archiveModal && (
            <ArchivePanel
                key={`${archiveModal.mode}-${archiveModal.document?.document_id || archiveModal.sourceRecordId}`}
                open
                compactUpload
                compactMode={archiveModal.mode}
                existingDocument={archiveModal.document}
                sourceModule="financial-declarations"
                categoryCode="financial-declaration"
                sourceRecordId={archiveModal.sourceRecordId}
                loadOnMount={false}
                onUploaded={loadArchiveDocuments}
                onClose={() => setArchiveModal(null)}
            />
        )}
        </div>
    );
}
