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

export default function TransfersPage() {
    const { activeEmployee } = useEmployee();
    const { hasRole } = useAuth();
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

    const canEdit = hasRole(['ADMIN', 'MANAGER']);
    const canDelete = hasRole(['ADMIN']);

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

    const fetchRecords = async () => {
        if (!activeEmployee) return;
        setLoading(true);
        try {
            const res = await apiFetch(`${API}/api/details/${activeEmployee.employee_id}/transfers`);
            const data = await res.json();
            const recordsData = Array.isArray(data) ? data : [];
            setRecords(recordsData);
            setHasFinalRecord(recordsData.some((r) => FINAL_STATUSES.includes(r.transfer_type)));
        } catch (error) { console.error('Fetch failed:', error); } finally { setLoading(false); }
    };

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
    }, [activeEmployee]);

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

    const validate = () => {
        if (!formData.decision_number) { alert('رقم القرار مطلوب'); return false; }
        if (!formData.transfer_date) { alert('تاريخ القرار مطلوب'); return false; }
        if (!formData.transfer_type) { alert('نوع الحالة مطلوب'); return false; }

        const isTimeBound = TIME_BOUND_STATUSES.includes(formData.transfer_type);

        if (SOURCE_WORKPLACE_CATEGORIES[formData.transfer_type] && !formData.from_workplace) {
            alert(`${SOURCE_WORKPLACE_LABELS[formData.transfer_type]} مطلوبة`);
            return false;
        }
        if (formData.transfer_type === 'نقل' && !formData.to_workplace) { alert('الجهة المنقول إليها مطلوبة'); return false; }
        if (formData.transfer_type === 'إعارة' && !formData.to_workplace) { alert('الجهة المعار إليها مطلوبة'); return false; }
        if (formData.transfer_type === 'ندب' && !formData.to_workplace) { alert('جهة الندب مطلوبة'); return false; }
        if (formData.transfer_type === 'قائم بالعمل') {
            if (!formData.to_workplace) { alert('جهة العمل مطلوبة'); return false; }
            if (!formData.governorate) { alert('المحافظة مطلوبة'); return false; }
            if (!formData.region) { alert('المنطقة مطلوبة'); return false; }
        }
        if (formData.transfer_type === 'ندب' && formData.delegation_type === 'داخلي') {
            if (!formData.governorate) { alert('المحافظة مطلوبة للندب الداخلي'); return false; }
            if (!formData.region) { alert('المنطقة مطلوبة للندب الداخلي'); return false; }
        }

        if (isTimeBound && !formData.end_date) { alert('تاريخ الانتهاء مطلوب للحالات المؤقتة'); return false; }

        if (formData.end_date && formData.transfer_date && new Date(formData.end_date) < new Date(formData.transfer_date)) {
            alert('تاريخ الانتهاء يجب أن يكون بعد أو مساوٍ لتاريخ القرار');
            return false;
        }

        return true;
    };

    const handleAdd = async (e) => {
        e.preventDefault();
        if (!canEdit) return;
        if (!validate()) return;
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
                fetchRecords();
            } else {
                const err = await res.json().catch(() => ({ message: 'فشل إضافة السجل' }));
                alert(err.message || 'فشل إضافة السجل');
            }
        } catch (error) { console.error('Save failed:', error); alert('فشل إضافة السجل'); } finally { setSaving(false); }
    };

    const handleDelete = async (id) => {
        if (!canDelete) return;
        if (!confirm('هل أنت متأكد من حذف هذا السجل؟')) return;
        try {
            const res = await apiFetch(`${API}/api/details/transfers/${id}`, { method: 'DELETE' });
            if (res.ok) fetchRecords();
        } catch (error) { console.error('Delete failed:', error); }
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
                    <span className={styles.readonlyNote}></span>
                ) : (
                    <span className={styles.readonlyNote}>وضع العرض فقط</span>
                )
            }>
                <form onSubmit={handleAdd} className={styles.formSection}>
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
                                label="مدة الندب"
                                value={formData.delegation_duration}
                                onChange={(e) => handleChange('delegation_duration', e.target.value)}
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
                    ) : canEdit ? (
                        <button type="submit" className={styles.saveBtn} disabled={saving}>
                            {saving ? 'جاري الإضافة...' : 'إضافة الحالة الوظيفية'}
                        </button>
                    ) : <p className={styles.readonlyNote}>وضع العرض فقط</p>}
                </form>

                <div className={styles.tableWrapper}>
                    <h4>سجلات الحالة الوظيفية</h4>
                    <table className={styles.table}>
                        <thead>
                            <tr>
                                <th>رقم القرار</th>
                                <th>التاريخ</th>
                                <th>النوع</th>
                                <th>حالة التنفيذ</th>
                                <th>التفاصيل</th>
                                {canDelete && <th>الإجراءات</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {records.length > 0 ? records.map(r => (
                                <tr key={r.transfer_id}>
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
                                    {canDelete && <td><button onClick={() => handleDelete(r.transfer_id)} className={styles.delBtn}>حذف</button></td>}
                                </tr>
                            )) : (
                                <tr><td colSpan={canDelete ? 6 : 5} className={styles.noData}>لا يوجد سجلات</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
}
