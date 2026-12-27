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

const API = 'http://localhost:5001';

const TIME_BOUND_STATUSES = ['ندب', 'إعارة'];
const FINAL_STATUSES = [
    'متوفي',
    'معاش',
    'انتهاء الخدمة للاستقالة',
    'انتهاء الخدمة للعجز المرضي',
    'انهاء خدمة للصالح العام',
    'انتهاء خدمة للصالح العام',
    'فصل من الخدمة',
    'انتهاء الخدمة'
];
const SOURCE_WORKPLACE_CATEGORIES = {
    'ندب': 'delegation_from_workplace',
    'نقل': 'transfer_from_workplace',
    'إعارة': 'loan_from_workplace'
};
const SOURCE_WORKPLACE_LABELS = {
    'ندب': 'الجهة المنتدب منها',
    'نقل': 'الجهة المنقول منها',
    'إعارة': 'الجهة المعار منها'
};
const TRANSFER_ARCHIVE_CATEGORIES = {
    'قائم بالعمل': 'job-receipt',
    'نقل': 'transfer',
    'إعارة': 'secondment',
    'ندب': 'delegation',
    'متوفي': 'end-of-service',
    'معاش': 'end-of-service',
    'انتهاء الخدمة للاستقالة': 'resignation',
    'انتهاء الخدمة للعجز المرضي': 'end-of-service',
    'انهاء خدمة للصالح العام': 'separation',
    'انتهاء خدمة للصالح العام': 'separation',
    'فصل من الخدمة': 'separation',
    'انتهاء الخدمة': 'end-of-service'
};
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

export default function TransfersPage() {
    const { activeEmployee, setActiveEmployee, refreshEmployeeHeaderData } = useEmployee();
    const { user, hasRole } = useAuth();
    const [records, setRecords] = useState([]);
    const [statusOptions, setStatusOptions] = useState([]);
    const [workplaceOptions, setWorkplaceOptions] = useState([]);
    const [externalWorkplaceOptions, setExternalWorkplaceOptions] = useState([]);
    const [transferDestinationOptions, setTransferDestinationOptions] = useState([]);
    const [transferGovernorateOptions, setTransferGovernorateOptions] = useState([]);
    const [transferRegionOptions, setTransferRegionOptions] = useState([]);
    const [loanWorkplaceOptions, setLoanWorkplaceOptions] = useState([]);
    const [currentWorkplaceOptions, setCurrentWorkplaceOptions] = useState([]);
    const [currentGovernorateOptions, setCurrentGovernorateOptions] = useState([]);
    const [currentRegionOptions, setCurrentRegionOptions] = useState([]);
    const [internalDelegationGovernorateOptions, setInternalDelegationGovernorateOptions] = useState([]);
    const [internalDelegationRegionOptions, setInternalDelegationRegionOptions] = useState([]);
    const [delegationSourceOptions, setDelegationSourceOptions] = useState([]);
    const [transferSourceOptions, setTransferSourceOptions] = useState([]);
    const [loanSourceOptions, setLoanSourceOptions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [hasFinalRecord, setHasFinalRecord] = useState(false);
    const [updatingExecutionId, setUpdatingExecutionId] = useState(null);
    const [deletingTransferId, setDeletingTransferId] = useState(null);
    const [editingTransferId, setEditingTransferId] = useState(null);
    const editFormAnchorRef = useRef(null);
    const [editFormData, setEditFormData] = useState({
        transfer_type: '', decision_number: '', transfer_date: '', from_workplace: '', to_workplace: '',
        governorate: 'القاهرة', region: '', decision_execution_date: '', end_date: '',
        delegation_type: 'داخلي', delegation_duration: '', is_executed: false
    });
    const [archiveDocuments, setArchiveDocuments] = useState([]);
    const [archiveStatusLoading, setArchiveStatusLoading] = useState(false);
    const [archiveStatusError, setArchiveStatusError] = useState(null);
    const [archiveModal, setArchiveModal] = useState(null);

    const canEdit = hasRole(['ADMIN', 'MANAGER']);
    const canDelete = hasRole(['ADMIN']);
    const canArchive = hasRole(['ARCHIVER', 'MANAGER', 'ADMIN']);
    const canManageArchive = hasRole(['MANAGER', 'ADMIN']);
    const showActions = canDelete || canArchive;

    const [formData, setFormData] = useState({
        transfer_type: '', decision_number: '', transfer_date: '', from_workplace: '', to_workplace: '',
        governorate: 'القاهرة', region: '', decision_execution_date: '', end_date: '',
        delegation_type: 'داخلي', delegation_duration: '', is_executed: false
    });

    const sourceWorkplaceOptions = formData.transfer_type === 'ندب'
        ? delegationSourceOptions
        : formData.transfer_type === 'نقل'
            ? transferSourceOptions
            : formData.transfer_type === 'إعارة'
                ? loanSourceOptions
                : [];
    const editSourceWorkplaceOptions = editFormData.transfer_type === 'ندب'
        ? delegationSourceOptions
        : editFormData.transfer_type === 'نقل'
            ? transferSourceOptions
            : editFormData.transfer_type === 'إعارة'
                ? loanSourceOptions
                : [];

    useEffect(() => {
        if (editingTransferId !== null) {
            editFormAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, [editingTransferId]);

    const employeeId = activeEmployee?.employee_id;

    const fetchRecords = useCallback(async () => {
        if (!employeeId) return;
        setLoading(true);
        try {
            const res = await apiFetch(`${API}/api/details/${employeeId}/transfers`);
            const data = await res.json();
            const recordsData = Array.isArray(data) ? data : [];
            setRecords(recordsData);
            setHasFinalRecord(recordsData.some((r) => FINAL_STATUSES.includes(r.transfer_type)));
            const effectiveRecord = recordsData.find((record) =>
                record.is_executed === 1
                || record.is_executed === true
                || !['نقل', 'إعارة', 'ندب'].includes(record.transfer_type)
            );
            const employmentStatus = effectiveRecord?.transfer_type || null;
            setActiveEmployee(previous => {
                if (previous?.employee_id !== employeeId || previous.employment_status === employmentStatus) {
                    return previous;
                }
                return { ...previous, employment_status: employmentStatus };
            });
            await refreshEmployeeHeaderData();
        } catch (error) { console.error('Fetch failed:', error); } finally { setLoading(false); }
    }, [employeeId, setActiveEmployee, refreshEmployeeHeaderData]);

    const loadTransferArchiveDocuments = useCallback(async () => {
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
            const categoryCodes = [...new Set(Object.values(TRANSFER_ARCHIVE_CATEGORIES))];
            const responses = await Promise.all(categoryCodes.map((categoryCode) => (
                apiFetch(`${API}/api/archive/${employeeId}/documents?category_code=${categoryCode}`)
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
            setArchiveDocuments(documents.filter((document) => document.source_module === 'transfers'));
        } catch (error) {
            console.error('Failed to load transfer archive documents:', error);
            setArchiveStatusError('تعذر تحميل حالة الأرشفة');
        } finally {
            setArchiveStatusLoading(false);
        }
    }, [activeEmployee?.employee_id, canArchive]);

    const getTransferArchiveDocument = (record, categoryCode) => archiveDocuments.find((document) => (
        document.source_module === 'transfers'
        && String(document.source_record_id) === String(record.transfer_id)
        && document.category_code === categoryCode
    ));

    const canModifyArchiveDocument = (document) => (
        ['draft', 'pending-review', 'rejected'].includes(document.status)
        && (canManageArchive || String(document.created_by) === String(user?.id ?? user?.employee_id))
    );

    useEffect(() => {
        fetchRecords();
        apiFetch(`${API}/api/reference-data/values?category=functional_status`)
            .then(res => res.ok ? res.json() : [])
            .then(data => setStatusOptions(Array.isArray(data) ? data : []))
            .catch(err => console.error('Failed to load status options:', err));
        apiFetch(`${API}/api/reference-data/values?category=transfer_workplace`)
            .then(res => res.ok ? res.json() : [])
            .then(data => setWorkplaceOptions(Array.isArray(data) ? data : []))
            .catch(err => console.error('Failed to load internal delegation workplace options:', err));
        apiFetch(`${API}/api/reference-data/values?category=external_delegation_workplace`)
            .then(res => res.ok ? res.json() : [])
            .then(data => setExternalWorkplaceOptions(Array.isArray(data) ? data : []))
            .catch(err => console.error('Failed to load external delegation workplace options:', err));
        apiFetch(`${API}/api/reference-data/values?category=transfer_destination`)
            .then(res => res.ok ? res.json() : [])
            .then(data => setTransferDestinationOptions(Array.isArray(data) ? data : []))
            .catch(err => console.error('Failed to load transfer destination options:', err));
        apiFetch(`${API}/api/reference-data/values?category=transfer_governorate`)
            .then(res => res.ok ? res.json() : [])
            .then(data => setTransferGovernorateOptions(Array.isArray(data) ? data : []))
            .catch(err => console.error('Failed to load transfer governorate options:', err));
        apiFetch(`${API}/api/reference-data/values?category=transfer_region`)
            .then(res => res.ok ? res.json() : [])
            .then(data => setTransferRegionOptions(Array.isArray(data) ? data : []))
            .catch(err => console.error('Failed to load transfer region options:', err));
        apiFetch(`${API}/api/reference-data/values?category=loan_workplace`)
            .then(res => res.ok ? res.json() : [])
            .then(data => setLoanWorkplaceOptions(Array.isArray(data) ? data : []))
            .catch(err => console.error('Failed to load loan workplace options:', err));
        apiFetch(`${API}/api/reference-data/values?category=current_workplace`)
            .then(res => res.ok ? res.json() : [])
            .then(data => setCurrentWorkplaceOptions(Array.isArray(data) ? data : []))
            .catch(err => console.error('Failed to load current workplace options:', err));
        apiFetch(`${API}/api/reference-data/values?category=current_governorate`)
            .then(res => res.ok ? res.json() : [])
            .then(data => setCurrentGovernorateOptions(Array.isArray(data) ? data : []))
            .catch(err => console.error('Failed to load current governorate options:', err));
        apiFetch(`${API}/api/reference-data/values?category=current_region`)
            .then(res => res.ok ? res.json() : [])
            .then(data => setCurrentRegionOptions(Array.isArray(data) ? data : []))
            .catch(err => console.error('Failed to load current region options:', err));
        apiFetch(`${API}/api/reference-data/values?category=internal_delegation_governorate`)
            .then(res => res.ok ? res.json() : [])
            .then(data => setInternalDelegationGovernorateOptions(Array.isArray(data) ? data : []))
            .catch(err => console.error('Failed to load internal delegation governorate options:', err));
        apiFetch(`${API}/api/reference-data/values?category=internal_delegation_region`)
            .then(res => res.ok ? res.json() : [])
            .then(data => setInternalDelegationRegionOptions(Array.isArray(data) ? data : []))
            .catch(err => console.error('Failed to load internal delegation region options:', err));
        apiFetch(`${API}/api/reference-data/values?category=delegation_from_workplace`)
            .then(res => res.ok ? res.json() : [])
            .then(data => setDelegationSourceOptions(Array.isArray(data) ? data : []))
            .catch(err => console.error('Failed to load delegation source options:', err));
        apiFetch(`${API}/api/reference-data/values?category=transfer_from_workplace`)
            .then(res => res.ok ? res.json() : [])
            .then(data => setTransferSourceOptions(Array.isArray(data) ? data : []))
            .catch(err => console.error('Failed to load transfer source options:', err));
        apiFetch(`${API}/api/reference-data/values?category=loan_from_workplace`)
            .then(res => res.ok ? res.json() : [])
            .then(data => setLoanSourceOptions(Array.isArray(data) ? data : []))
            .catch(err => console.error('Failed to load loan source options:', err));
    }, [fetchRecords]);

    useEffect(() => {
        loadTransferArchiveDocuments();
    }, [loadTransferArchiveDocuments]);

    const handleChange = (key, value) => {
        setFormData({ ...formData, [key]: value });
    };

    const resetForm = () => {
        setFormData({
            transfer_type: '', decision_number: '', transfer_date: '', from_workplace: '', to_workplace: '',
            governorate: 'القاهرة', region: '', decision_execution_date: '', end_date: '',
            delegation_type: 'داخلي', delegation_duration: '', is_executed: false
        });
    };

    const validate = (data) => {
        if (!data.decision_number) { alert('رقم القرار مطلوب'); return false; }
        if (!data.transfer_date) { alert('تاريخ القرار مطلوب'); return false; }
        if (!data.transfer_type) { alert('نوع الحالة مطلوب'); return false; }

        const isTimeBound = TIME_BOUND_STATUSES.includes(data.transfer_type);

        if (SOURCE_WORKPLACE_CATEGORIES[data.transfer_type] && !data.from_workplace) {
            alert(`${SOURCE_WORKPLACE_LABELS[data.transfer_type]} مطلوبة`);
            return false;
        }
        if (data.transfer_type === 'نقل' && !data.to_workplace) { alert('الجهة المنقول إليها مطلوبة'); return false; }
        if (data.transfer_type === 'إعارة' && !data.to_workplace) { alert('الجهة المعار إليها مطلوبة'); return false; }
        if (data.transfer_type === 'ندب' && !data.to_workplace) { alert('جهة الندب مطلوبة'); return false; }
        if (data.transfer_type === 'قائم بالعمل') {
            if (!data.to_workplace) { alert('جهة العمل مطلوبة'); return false; }
            if (!data.governorate) { alert('المحافظة مطلوبة'); return false; }
            if (!data.region) { alert('المنطقة مطلوبة'); return false; }
        }
        if (data.transfer_type === 'ندب' && data.delegation_type === 'داخلي') {
            if (!data.governorate) { alert('المحافظة مطلوبة للندب الداخلي'); return false; }
            if (!data.region) { alert('المنطقة مطلوبة للندب الداخلي'); return false; }
        }

        if (isTimeBound && !data.end_date) { alert('تاريخ الانتهاء مطلوب للحالات المؤقتة'); return false; }

        if (data.end_date && data.transfer_date && new Date(data.end_date) < new Date(data.transfer_date)) {
            alert('تاريخ الانتهاء يجب أن يكون بعد أو مساوٍ لتاريخ القرار');
            return false;
        }

        return true;
    };

    const handleAdd = async (e) => {
        e.preventDefault();
        if (!canEdit) return;
        if (!validate(formData)) return;
        setSaving(true);
        try {
            const payload = { ...formData, transfer_type: formData.transfer_type };
            const res = await apiFetch(`${API}/api/details/${activeEmployee.employee_id}/transfers`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) {
                resetForm();
                await fetchRecords();
            } else {
                const err = await res.json().catch(() => ({ message: 'فشل إضافة السجل' }));
                alert(err.message || 'فشل إضافة السجل');
            }
        } catch (error) { console.error('Save failed:', error); alert('فشل إضافة السجل'); } finally { setSaving(false); }
    };

    const handleDelete = async (id) => {
        if (!canDelete) return;
        if (!window.confirm(`تحذير: سيتم حذف سجل التحويل رقم ${id} نهائيًا، وحذف جميع مستندات وملفات الأرشيف المرتبطة به. لا يمكن التراجع عن هذا الإجراء. هل تريد المتابعة؟`)) return;
        setDeletingTransferId(id);
        try {
            const res = await apiFetch(`${API}/api/details/transfers/${id}`, { method: 'DELETE' });
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.message || 'فشل حذف السجل والأرشيف المرتبط به.');
            }
            const result = await res.json();
            await Promise.all([fetchRecords(), loadTransferArchiveDocuments()]);
            alert(result.cleanupPending
                ? 'تم حذف السجل ومستندات الأرشيف، لكن تعذر حذف بعض الملفات من وحدة التخزين؛ يرجى مراجعة مسؤول النظام.'
                : `تم حذف سجل التحويل وجميع مستندات الأرشيف المرتبطة به نهائيًا (${result.archiveDocumentsDeleted} مستند).`);
        } catch (error) {
            console.error('Delete failed:', error);
            alert(error.message || 'فشل حذف السجل والأرشيف المرتبط به.');
        } finally {
            setDeletingTransferId(null);
        }
    };

    const handleEdit = (record) => {
        if (!canEdit) return;
        setEditFormData({
            transfer_type: record.transfer_type,
            decision_number: record.decision_number,
            transfer_date: record.transfer_date ? String(record.transfer_date).slice(0, 10) : '',
            from_workplace: record.from_workplace || '',
            to_workplace: record.to_workplace || '',
            governorate: record.governorate || '',
            region: record.region || '',
            decision_execution_date: record.decision_execution_date ? String(record.decision_execution_date).slice(0, 10) : '',
            end_date: record.end_date ? String(record.end_date).slice(0, 10) : '',
            delegation_type: record.delegation_type || 'داخلي',
            delegation_duration: record.delegation_duration || '',
            is_executed: record.is_executed === 1 || record.is_executed === true
        });
        setEditingTransferId(record.transfer_id);
    };

    const handleSaveEdit = async (e) => {
        e.preventDefault();
        if (!canEdit) return;
        if (!validate(editFormData)) return;
        setSaving(true);
        try {
            const payload = { ...editFormData, transfer_type: editFormData.transfer_type };
            const res = await apiFetch(`${API}/api/details/${activeEmployee.employee_id}/transfers/${editingTransferId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) {
                setEditingTransferId(null);
                await fetchRecords();
            } else {
                const err = await res.json().catch(() => ({ message: 'فشل تحديث السجل' }));
                alert(err.message || 'فشل تحديث السجل');
            }
        } catch (error) { console.error('Update failed:', error); alert('فشل تحديث السجل'); } finally { setSaving(false); }
    };

    const handleExecutionChange = async (id, isExecuted) => {
        if (!canEdit) return;
        setUpdatingExecutionId(id);
        try {
            const res = await apiFetch(`${API}/api/details/${activeEmployee.employee_id}/transfers/${id}/execution`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_executed: isExecuted })
            });
            if (res.ok) {
                await fetchRecords();
            } else {
                const err = await res.json().catch(() => ({ message: 'فشل تحديث حالة التنفيذ' }));
                alert(err.message || 'فشل تحديث حالة التنفيذ');
            }
        } catch (error) {
            console.error('Update execution status failed:', error);
            alert('فشل تحديث حالة التنفيذ');
        } finally {
            setUpdatingExecutionId(null);
        }
    };

    if (!activeEmployee) return <div className={styles.container}><p>برجاء اختيار موظف أولاً من الصفحة الرئيسية.</p></div>;

    const isTimeBound = TIME_BOUND_STATUSES.includes(formData.transfer_type);

    const detailLabel = (type) => {
        switch (type) {
            case 'نقل': return 'تاريخ التنفيذ';
            case 'متوفي': return 'تاريخ الوفاة';
            case 'معاش': return 'تاريخ الإحالة';
            case 'انتهاء الخدمة للاستقالة': return 'تاريخ التنفيذ';
            case 'انتهاء الخدمة للعجز المرضي': return 'تاريخ التنفيذ';
            case 'انهاء خدمة للصالح العام':
            case 'انتهاء خدمة للصالح العام':
            case 'فصل من الخدمة':
            case 'انتهاء الخدمة': return 'تاريخ التنفيذ';
            default: return '';
        }
    };

    const formatDate = (date) => date ? new Date(date).toLocaleDateString('ar-EG') : 'N/A';

    return (
        <div className={styles.container}>
            <EmployeeHeader />
<Card title="الحالة الوظيفية" actions={
    canEdit ? (
        <Button type="submit" variant="primary" size="md" disabled={saving} form="transfers-form">
            {saving ? 'جاري الإضافة...' : 'إضافة الحالة الوظيفية'}
        </Button>
    ) : (
        <span className={styles.readonlyNote}>وضع العرض فقط</span>
    )
}>
    <form id="transfers-form" onSubmit={handleAdd} className={styles.formSection}>
                    <div className={styles.grid}>
                        <FormField
                            disabled={!canEdit}
                            label="رقم القرار"
                            value={formData.decision_number}
                            onChange={(e) => handleChange('decision_number', e.target.value)}
                            required
                        />
                        <FormField
                            disabled={!canEdit}
                            label="تاريخ القرار"
                            type="date"
                            value={formData.transfer_date}
                            onChange={(e) => handleChange('transfer_date', e.target.value)}
                            required
                        />
                        <FormField
                            disabled={!canEdit || !statusOptions.length}
                            label="نوع الحالة"
                            type="select"
                            options={statusOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                            value={formData.transfer_type}
                            onChange={(e) => {
                                const transferType = e.target.value;
                                setFormData(previous => ({
                                    ...previous,
                                    transfer_type: transferType,
                                    from_workplace: '',
                                    ...(previous.transfer_type === 'قائم بالعمل' || transferType === 'قائم بالعمل' ||
                                        previous.transfer_type === 'ندب' || transferType === 'ندب'
                                        ? { to_workplace: '', governorate: transferType === 'نقل' ? 'القاهرة' : '', region: '' }
                                        : {})
                                }));
                            }}
                            required
                        />
                    </div>

                    {['نقل', 'إعارة', 'ندب'].includes(formData.transfer_type) && (
                        <div className={styles.grid}>
                            <FormField
                                disabled={!canEdit}
                                label="حالة تنفيذ القرار"
                                type="select"
                                options={[
                                    { label: 'لم ينفذ', value: 'false' },
                                    { label: 'تم التنفيذ', value: 'true' }
                                ]}
                                value={formData.is_executed ? 'true' : 'false'}
                                onChange={(e) => handleChange('is_executed', e.target.value === 'true')}
                                required
                            />
                        </div>
                    )}

                    {SOURCE_WORKPLACE_CATEGORIES[formData.transfer_type] && (
                        <div className={styles.grid}>
                            <FormField
                                disabled={!canEdit || !sourceWorkplaceOptions.length}
                                label={SOURCE_WORKPLACE_LABELS[formData.transfer_type]}
                                type="select"
                                options={sourceWorkplaceOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                value={formData.from_workplace}
                                onChange={(e) => handleChange('from_workplace', e.target.value)}
                                required
                            />
                        </div>
                    )}

                    {formData.transfer_type === 'قائم بالعمل' && (
                        <div className={styles.grid}>
                            <FormField
                                disabled={!canEdit || !currentWorkplaceOptions.length}
                                label="جهة العمل"
                                type="select"
                                options={currentWorkplaceOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                value={formData.to_workplace}
                                onChange={(e) => handleChange('to_workplace', e.target.value)}
                                required
                            />
                            <FormField
                                disabled={!canEdit || !currentGovernorateOptions.length}
                                label="المحافظة"
                                type="select"
                                options={currentGovernorateOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                value={formData.governorate}
                                onChange={(e) => handleChange('governorate', e.target.value)}
                                required
                            />
                            <FormField
                                disabled={!canEdit || !currentRegionOptions.length}
                                label="المنطقة"
                                type="select"
                                options={currentRegionOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                value={formData.region}
                                onChange={(e) => handleChange('region', e.target.value)}
                                required
                            />
                        </div>
                    )}

                    {formData.transfer_type === 'نقل' && (
                        <div className={styles.grid}>
                            <FormField
                                disabled={!canEdit}
                                label="الجهة المنقول إليها"
                                type="autocomplete"
                                listId="transfer-destination-options"
                                options={transferDestinationOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                value={formData.to_workplace}
                                onChange={(e) => handleChange('to_workplace', e.target.value)}
                                required
                            />
                            <FormField
                                disabled={!canEdit}
                                label="المحافظة"
                                type="autocomplete"
                                listId="transfer-governorate-options"
                                options={transferGovernorateOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                value={formData.governorate}
                                onChange={(e) => handleChange('governorate', e.target.value)}
                            />
                            <FormField
                                disabled={!canEdit}
                                label="المنطقة"
                                type="autocomplete"
                                listId="transfer-region-options"
                                options={transferRegionOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                value={formData.region}
                                onChange={(e) => handleChange('region', e.target.value)}
                            />
                            <FormField
                                disabled={!canEdit}
                                label={detailLabel('نقل')}
                                type="date"
                                value={formData.decision_execution_date}
                                onChange={(e) => handleChange('decision_execution_date', e.target.value)}
                            />
                        </div>
                    )}

                    {formData.transfer_type === 'ندب' && (
                        <div className={styles.grid}>
                            <FormField
                                disabled={!canEdit}
                                label="نوع الندب"
                                type="select"
                                options={[{ label: 'داخلي', value: 'داخلي' }, { label: 'خارجي', value: 'خارجي' }]}
                                value={formData.delegation_type}
                                onChange={(e) => {
                                    setFormData(previous => ({
                                        ...previous,
                                        delegation_type: e.target.value,
                                        to_workplace: '',
                                        governorate: '',
                                        region: ''
                                    }));
                                }}
                            />
                            <FormField
                                disabled={!canEdit}
                                label={`جهة الندب ${formData.delegation_type}`}
                                type="autocomplete"
                                listId={`delegation-workplace-${formData.delegation_type}`}
                                options={(formData.delegation_type === 'خارجي' ? externalWorkplaceOptions : workplaceOptions)
                                    .map(o => ({ label: o.label || o.value, value: o.value }))}
                                value={formData.to_workplace}
                                onChange={(e) => handleChange('to_workplace', e.target.value)}
                                required
                            />
                            {formData.delegation_type === 'داخلي' && (
                                <>
                                    <FormField
                                        disabled={!canEdit || !internalDelegationGovernorateOptions.length}
                                        label="المحافظة"
                                        type="select"
                                        options={internalDelegationGovernorateOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                        value={formData.governorate}
                                        onChange={(e) => handleChange('governorate', e.target.value)}
                                        required
                                    />
                                    <FormField
                                        disabled={!canEdit || !internalDelegationRegionOptions.length}
                                        label="المنطقة"
                                        type="select"
                                        options={internalDelegationRegionOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                        value={formData.region}
                                        onChange={(e) => handleChange('region', e.target.value)}
                                        required
                                    />
                                </>
                            )}
                            <FormField
                                disabled={!canEdit}
                                label="تاريخ التنفيذ"
                                type="date"
                                value={formData.decision_execution_date}
                                onChange={(e) => handleChange('decision_execution_date', e.target.value)}
                            />
                            <FormField
                                disabled={!canEdit}
                                label="تاريخ الانتهاء"
                                type="date"
                                value={formData.end_date}
                                onChange={(e) => handleChange('end_date', e.target.value)}
                                required
                            />
                        </div>
                    )}

                    {formData.transfer_type === 'إعارة' && (
                        <div className={styles.grid}>
                            <FormField
                                disabled={!canEdit}
                                label="تاريخ التنفيذ"
                                type="date"
                                value={formData.decision_execution_date}
                                onChange={(e) => handleChange('decision_execution_date', e.target.value)}
                            />
                            <FormField
                                disabled={!canEdit}
                                label="تاريخ الانتهاء"
                                type="date"
                                value={formData.end_date}
                                onChange={(e) => handleChange('end_date', e.target.value)}
                                required
                            />
                            <FormField
                                disabled={!canEdit}
                                label="الجهة المعار إليها"
                                type="autocomplete"
                                listId="loan-workplace-options"
                                options={loanWorkplaceOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                value={formData.to_workplace}
                                onChange={(e) => handleChange('to_workplace', e.target.value)}
                                required
                            />
                        </div>
                    )}

                    {FINAL_STATUSES.includes(formData.transfer_type) && (
                        <div className={styles.grid}>
                            <FormField
                                disabled={!canEdit}
                                label={detailLabel(formData.transfer_type)}
                                type="date"
                                value={formData.decision_execution_date}
                                onChange={(e) => handleChange('decision_execution_date', e.target.value)}
                            />
                        </div>
                    )}

                    {hasFinalRecord ? (
                        <p className={styles.readonlyNote}>
                            لا يمكن إضافة سجل جديد: يوجد سجل نهائي سابق (وفاة / معاش / إنهاء خدمة / فصل). يرجى حذفه أولاً.
                        </p>
                    ) : <p className={styles.readonlyNote}> </p>}
                </form>

                <div className={styles.tableWrapper}>
                    <h4>سجلات الحالة الوظيفية</h4>
                    <table className={`${styles.table} ${showActions ? styles.tableWithActions : styles.tableWithoutActions}`}>
                        <thead>
                            <tr>
                                <th>معرّف التحويل</th>
                                <th>رقم القرار</th>
                                <th>التاريخ</th>
                                <th>النوع</th>
                                <th>حالة التنفيذ</th>
                                <th>التفاصيل</th>
                                <th>حالة الأرشفة</th>
                                {showActions && <th>الإجراءات</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {records.length > 0 ? records.map((r) => {
                                const archiveCategoryCode = TRANSFER_ARCHIVE_CATEGORIES[r.transfer_type];
                                const archiveDocument = archiveCategoryCode
                                    ? getTransferArchiveDocument(r, archiveCategoryCode)
                                    : null;
                                const canModifyDocument = archiveDocument && canModifyArchiveDocument(archiveDocument);
                                const archiveStatusColor = archiveDocument
                                    ? ARCHIVE_STATUS_COLORS[archiveDocument.status] || '#64748b'
                                    : null;

                                return (
                                    <tr key={r.transfer_id}>
                                        <td>{r.transfer_id}</td>
                                        <td>{r.decision_number}</td>
                                        <td>{formatDate(r.transfer_date)}</td>
                                        <td>{r.transfer_type}</td>
                                        <td>
                                            {['نقل', 'إعارة', 'ندب'].includes(r.transfer_type) ? (
                                                canEdit ? (
                                                    <select
                                                        className={styles.executionSelect}
                                                        value={r.is_executed === 1 || r.is_executed === true ? 'true' : 'false'}
                                                        disabled={updatingExecutionId === r.transfer_id}
                                                        onChange={(e) => handleExecutionChange(r.transfer_id, e.target.value === 'true')}
                                                    >
                                                        <option value="false">لم ينفذ</option>
                                                        <option value="true">تم التنفيذ</option>
                                                    </select>
                                                ) : (
                                                    r.is_executed === 1 || r.is_executed === true ? 'تم التنفيذ' : 'لم ينفذ'
                                                )
                                            ) : '-'}
                                        </td>
                                        <td>{r.transfer_type === 'قائم بالعمل' ? `${r.to_workplace || ''} - ${r.governorate || ''} - ${r.region || ''}` : r.transfer_type === 'نقل' ? `من ${r.from_workplace || '---'} إلى ${r.to_workplace || '---'} - ${r.governorate || ''}` : r.transfer_type === 'ندب' ? `من ${r.from_workplace || '---'} إلى ${r.to_workplace || '---'} (${r.delegation_type || ''})${r.delegation_type === 'داخلي' ? ` - ${r.governorate || ''} - ${r.region || ''}` : ''} - حتى ${formatDate(r.end_date)}` : r.transfer_type === 'إعارة' ? `من ${r.from_workplace || '---'} إلى ${r.to_workplace || '---'} - حتى ${formatDate(r.end_date)}` : r.decision_execution_date ? formatDate(r.decision_execution_date) : '-'}</td>
                                        <td>
                                            {!archiveCategoryCode || !canArchive ? (
                                                '—'
                                            ) : archiveStatusLoading ? (
                                                'جاري التحميل...'
                                            ) : archiveStatusError ? (
                                                <span style={{ color: 'var(--danger)' }}>{archiveStatusError}</span>
                                            ) : archiveDocument ? (
                                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.25rem' }}>
                                                    <span style={{ color: archiveStatusColor, background: '#f1f5f9', borderRadius: '999px', padding: '0.25rem 0.65rem', fontSize: '0.75rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
                                                        {ARCHIVE_STATUS_LABELS[archiveDocument.status] || archiveDocument.status}
                                                    </span>
                                                    <small style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                                        رقم الأرشيف: {archiveDocument.archive_number || `TRANSFER-${r.transfer_id}`}
                                                    </small>
                                                </div>
                                            ) : (
                                                <span style={{ color: 'var(--text-muted)' }}>لا يوجد قرار مرفوع</span>
                                            )}
                                        </td>
                                        {showActions && (
                                            <td>
                                                <div style={{ display: 'flex', gap: '0.375rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                                                    {canEdit && (
                                                        <Button
                                                            type="button"
                                                            variant="success"
                                                            size="sm"
                                                            onClick={() => handleEdit(r)}
                                                            disabled={editingTransferId !== null && editingTransferId !== r.transfer_id}
                                                        >
                                                            تعديل
                                                        </Button>
                                                    )}
                                                    {canDelete && (
                                                        <Button
                                                            type="button"
                                                            variant="danger"
                                                            size="sm"
                                                            onClick={() => handleDelete(r.transfer_id)}
                                                            disabled={deletingTransferId === r.transfer_id}
                                                        >
                                                            حذف
                                                        </Button>
                                                    )}
                                                    {canArchive && archiveCategoryCode && !archiveStatusLoading && !archiveStatusError && !archiveDocument && (
                                                        <Button
                                                            type="button"
                                                            variant="primary"
                                                            size="sm"
                                                            onClick={() => setArchiveModal({ record: r, categoryCode: archiveCategoryCode, document: null, mode: 'create' })}
                                                        >
                                                            أرشفة المستند
                                                        </Button>
                                                    )}
                                                    {canArchive && canModifyDocument && (
                                                        <>
                                                            <Button
                                                                type="button"
                                                                variant="primary"
                                                                size="sm"
                                                                onClick={() => setArchiveModal({ record: r, categoryCode: archiveCategoryCode, document: archiveDocument, mode: 'append' })}
                                                            >
                                                                رفع ملف آخر
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                size="sm"
                                                                onClick={() => setArchiveModal({ record: r, categoryCode: archiveCategoryCode, document: archiveDocument, mode: 'edit' })}
                                                            >
                                                                {archiveDocument.status === 'draft' ? 'تعديل المسودة' : 'تعديل القرار'}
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
                                <tr><td colSpan={showActions ? 8 : 7} className={styles.noData}>لا يوجد سجلات</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            {editingTransferId && (
                <div ref={editFormAnchorRef} className={styles.editFormAnchor}>
                <Card title="تعديل سجل الحالة الوظيفية" className={styles.editCard}>
                    <form onSubmit={handleSaveEdit} className={styles.editForm}>
                        <div className={styles.grid}>
                            <FormField
                                disabled={!canEdit}
                                label="رقم القرار"
                                value={editFormData.decision_number}
                                onChange={(e) => setEditFormData({ ...editFormData, decision_number: e.target.value })}
                                required
                            />
                            <FormField
                                disabled={!canEdit}
                                label="تاريخ القرار"
                                type="date"
                                value={editFormData.transfer_date}
                                onChange={(e) => setEditFormData({ ...editFormData, transfer_date: e.target.value })}
                                required
                            />
                            <FormField
                                disabled={!canEdit || !statusOptions.length}
                                label="نوع الحالة"
                                type="select"
                                options={statusOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                value={editFormData.transfer_type}
                                onChange={(e) => {
                                    const transferType = e.target.value;
                                    setEditFormData(previous => ({
                                        ...previous,
                                        transfer_type: transferType,
                                        from_workplace: '',
                                        ...(previous.transfer_type === 'قائم بالعمل' || transferType === 'قائم بالعمل' ||
                                            previous.transfer_type === 'ندب' || transferType === 'ندب'
                                            ? { to_workplace: '', governorate: transferType === 'نقل' ? 'القاهرة' : '', region: '' }
                                            : {})
                                    }));
                                }}
                                required
                            />
                        </div>

                        {['نقل', 'إعارة', 'ندب'].includes(editFormData.transfer_type) && (
                            <div className={styles.grid}>
                                <FormField
                                    disabled={!canEdit}
                                    label="حالة تنفيذ القرار"
                                    type="select"
                                    options={[
                                        { label: 'لم ينفذ', value: 'false' },
                                        { label: 'تم التنفيذ', value: 'true' }
                                    ]}
                                    value={editFormData.is_executed ? 'true' : 'false'}
                                    onChange={(e) => setEditFormData({ ...editFormData, is_executed: e.target.value === 'true' })}
                                    required
                                />
                            </div>
                        )}

                        {SOURCE_WORKPLACE_CATEGORIES[editFormData.transfer_type] && (
                            <div className={styles.grid}>
                                <FormField
                                    disabled={!canEdit || !editSourceWorkplaceOptions.length}
                                    label={SOURCE_WORKPLACE_LABELS[editFormData.transfer_type]}
                                    type="autocomplete"
                                    listId={`edit-source-workplace-${editFormData.transfer_type}`}
                                    options={editSourceWorkplaceOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                    value={editFormData.from_workplace}
                                    onChange={(e) => setEditFormData({ ...editFormData, from_workplace: e.target.value })}
                                    required
                                />
                            </div>
                        )}

                        {editFormData.transfer_type === 'قائم بالعمل' && (
                            <div className={styles.grid}>
                                <FormField
                                    disabled={!canEdit || !currentWorkplaceOptions.length}
                                    label="جهة العمل"
                                    type="select"
                                    options={currentWorkplaceOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                    value={editFormData.to_workplace}
                                    onChange={(e) => setEditFormData({ ...editFormData, to_workplace: e.target.value })}
                                    required
                                />
                                <FormField
                                    disabled={!canEdit || !currentGovernorateOptions.length}
                                    label="المحافظة"
                                    type="select"
                                    options={currentGovernorateOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                    value={editFormData.governorate}
                                    onChange={(e) => setEditFormData({ ...editFormData, governorate: e.target.value })}
                                    required
                                />
                                <FormField
                                    disabled={!canEdit || !currentRegionOptions.length}
                                    label="المنطقة"
                                    type="select"
                                    options={currentRegionOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                    value={editFormData.region}
                                    onChange={(e) => setEditFormData({ ...editFormData, region: e.target.value })}
                                    required
                                />
                            </div>
                        )}

                        {editFormData.transfer_type === 'نقل' && (
                            <div className={styles.grid}>
                                <FormField
                                    disabled={!canEdit}
                                    label="الجهة المنقول إليها"
                                    type="autocomplete"
                                    listId="transfer-destination-options"
                                    options={transferDestinationOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                    value={editFormData.to_workplace}
                                    onChange={(e) => setEditFormData({ ...editFormData, to_workplace: e.target.value })}
                                    required
                                />
                                <FormField
                                    disabled={!canEdit}
                                    label="المحافظة"
                                    type="autocomplete"
                                    listId="transfer-governorate-options"
                                    options={transferGovernorateOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                    value={editFormData.governorate}
                                    onChange={(e) => setEditFormData({ ...editFormData, governorate: e.target.value })}
                                />
                                <FormField
                                    disabled={!canEdit}
                                    label="المنطقة"
                                    type="autocomplete"
                                    listId="transfer-region-options"
                                    options={transferRegionOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                    value={editFormData.region}
                                    onChange={(e) => setEditFormData({ ...editFormData, region: e.target.value })}
                                />
                                <FormField
                                    disabled={!canEdit}
                                    label={detailLabel('نقل')}
                                    type="date"
                                    value={editFormData.decision_execution_date}
                                    onChange={(e) => setEditFormData({ ...editFormData, decision_execution_date: e.target.value })}
                                />
                            </div>
                        )}

                        {editFormData.transfer_type === 'ندب' && (
                            <div className={styles.grid}>
                                <FormField
                                    disabled={!canEdit}
                                    label="نوع الندب"
                                    type="select"
                                    options={[{ label: 'داخلي', value: 'داخلي' }, { label: 'خارجي', value: 'خارجي' }]}
                                    value={editFormData.delegation_type}
                                    onChange={(e) => {
                                        setEditFormData(previous => ({
                                            ...previous,
                                            delegation_type: e.target.value,
                                            to_workplace: '',
                                            governorate: '',
                                            region: ''
                                        }));
                                    }}
                                />
                                <FormField
                                    disabled={!canEdit}
                                    label={`جهة الندب ${editFormData.delegation_type}`}
                                    type="autocomplete"
                                    listId={`delegation-workplace-${editFormData.delegation_type}`}
                                    options={(editFormData.delegation_type === 'خارجي' ? externalWorkplaceOptions : workplaceOptions)
                                        .map(o => ({ label: o.label || o.value, value: o.value }))}
                                    value={editFormData.to_workplace}
                                    onChange={(e) => setEditFormData({ ...editFormData, to_workplace: e.target.value })}
                                    required
                                />
                                {editFormData.delegation_type === 'داخلي' && (
                                    <>
                                        <FormField
                                            disabled={!canEdit || !internalDelegationGovernorateOptions.length}
                                            label="المحافظة"
                                            type="autocomplete"
                                            listId="edit-internal-delegation-governorate-options"
                                            options={internalDelegationGovernorateOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                            value={editFormData.governorate}
                                            onChange={(e) => setEditFormData({ ...editFormData, governorate: e.target.value })}
                                            required
                                        />
                                        <FormField
                                            disabled={!canEdit || !internalDelegationRegionOptions.length}
                                            label="المنطقة"
                                            type="autocomplete"
                                            listId="edit-internal-delegation-region-options"
                                            options={internalDelegationRegionOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                            value={editFormData.region}
                                            onChange={(e) => setEditFormData({ ...editFormData, region: e.target.value })}
                                            required
                                        />
                                    </>
                                )}
                                <FormField
                                    disabled={!canEdit}
                                    label="تاريخ التنفيذ"
                                    type="date"
                                    value={editFormData.decision_execution_date}
                                    onChange={(e) => setEditFormData({ ...editFormData, decision_execution_date: e.target.value })}
                                />
                                <FormField
                                    disabled={!canEdit}
                                    label="تاريخ الانتهاء"
                                    type="date"
                                    value={editFormData.end_date}
                                    onChange={(e) => setEditFormData({ ...editFormData, end_date: e.target.value })}
                                    required
                                />
                            </div>
                        )}

                        {editFormData.transfer_type === 'إعارة' && (
                            <div className={styles.grid}>
                                <FormField
                                    disabled={!canEdit}
                                    label="تاريخ التنفيذ"
                                    type="date"
                                    value={editFormData.decision_execution_date}
                                    onChange={(e) => setEditFormData({ ...editFormData, decision_execution_date: e.target.value })}
                                />
                                <FormField
                                    disabled={!canEdit}
                                    label="تاريخ الانتهاء"
                                    type="date"
                                    value={editFormData.end_date}
                                    onChange={(e) => setEditFormData({ ...editFormData, end_date: e.target.value })}
                                    required
                                />
                                <FormField
                                    disabled={!canEdit}
                                    label="الجهة المعار إليها"
                                    type="autocomplete"
                                    listId="loan-workplace-options"
                                    options={loanWorkplaceOptions.map(o => ({ label: o.label || o.value, value: o.value }))}
                                    value={editFormData.to_workplace}
                                    onChange={(e) => setEditFormData({ ...editFormData, to_workplace: e.target.value })}
                                    required
                                />
                            </div>
                        )}

                        {FINAL_STATUSES.includes(editFormData.transfer_type) && (
                            <div className={styles.grid}>
                                <FormField
                                    disabled={!canEdit}
                                    label={detailLabel(editFormData.transfer_type)}
                                    type="date"
                                    value={editFormData.decision_execution_date}
                                    onChange={(e) => setEditFormData({ ...editFormData, decision_execution_date: e.target.value })}
                                />
                            </div>
                        )}
                    <div className={styles.editActions}>
                        <Button type="submit" variant="primary" size="md" disabled={saving}>
                            {saving ? 'جاري الحفظ...' : 'حفظ التعديل'}
                        </Button>
                        <Button type="button" variant="outline" size="md" onClick={() => setEditingTransferId(null)}>إلغاء</Button>
                    </div>
                    </form>
                </Card>
                </div>
            )}

            {archiveModal && (
            <ArchivePanel
                key={`${archiveModal.mode}-${archiveModal.document?.document_id || archiveModal.record.transfer_id}`}
                open
                compactUpload
                compactMode={archiveModal.mode}
                existingDocument={archiveModal.document}
                sourceModule="transfers"
                categoryCode={archiveModal.categoryCode}
                sourceRecordId={archiveModal.record.transfer_id}
                loadOnMount={false}
                onUploaded={loadTransferArchiveDocuments}
                onClose={() => setArchiveModal(null)}
            />
        )}
        </div>
    );
}
