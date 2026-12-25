"use client";
import { useEffect, useState } from 'react';
import { useEmployee } from '@/context/EmployeeContext';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/utils/api';
import EmployeeHeader from '@/components/EmployeeHeader';
import Card from '@/components/Card';
import FormField from '@/components/FormField';
import styles from './page.module.css';

const API_ROOT = 'http://localhost:5001/api/details';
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
    const { hasRole } = useAuth();
    const [records, setRecords] = useState([]);
    const [gradeData, setGradeData] = useState(null);
    const [gradeHistory, setGradeHistory] = useState([]);
    const [formData, setFormData] = useState(emptyForm);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    const canEdit = hasRole(['ADMIN', 'MANAGER']);
    const canDelete = hasRole(['ADMIN']);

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

    useEffect(() => {
        setFormData(emptyForm);
        fetchRecords();
        fetchGradeData();
    }, [activeEmployee]);

    const handleAdd = async (event) => {
        event.preventDefault();
        if (!canEdit) return;
        if (!formData.declaration_year) { alert('سنة الإقرار مطلوبة'); return; }
        if (!formData.declaration_number) { alert('رقم الإقرار مطلوب'); return; }
        if (!formData.declaration_date) { alert('تاريخ الإقرار مطلوب'); return; }
        if (!formData.declaration_status) { alert('حالة الإقرار مطلوبة'); return; }

        setSaving(true);
        try {
            const res = await apiFetch(`${API_ROOT}/${activeEmployee.employee_id}/financial-declarations`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            if (!res.ok) throw new Error('فشل حفظ الإقرار');
            setFormData(emptyForm);
            await fetchRecords();
            alert('تم إضافة الإقرار بنجاح!');
        } catch (error) {
            console.error('Save financial declaration failed:', error);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id) => {
        if (!canDelete) return;
        if (!confirm('هل أنت متأكد من حذف هذا الإقرار؟')) return;
        try {
            await apiFetch(`${API_ROOT}/${activeEmployee.employee_id}/financial-declarations/${id}`, {
                method: 'DELETE'
            });
            await fetchRecords();
        } catch (error) {
            console.error('Delete financial declaration failed:', error);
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

            <Card title="إضافة إقرار ذمة مالية">
                <form onSubmit={handleAdd} className={styles.grid}>
                    <FormField
                        disabled={!canEdit}
                        label="السنة"
                        type="number"
                        value={formData.declaration_year}
                        onChange={(event) => setFormData({ ...formData, declaration_year: event.target.value })}
                        required
                    />
                    <FormField
                        disabled={!canEdit}
                        label="رقم الإقرار"
                        value={formData.declaration_number}
                        onChange={(event) => setFormData({ ...formData, declaration_number: event.target.value })}
                        required
                    />
                    <FormField
                        disabled={!canEdit}
                        label="تاريخ الإقرار"
                        type="date"
                        value={formData.declaration_date}
                        onChange={(event) => setFormData({ ...formData, declaration_date: event.target.value })}
                        required
                    />
                    <FormField
                        disabled={!canEdit}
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
                            disabled={!canEdit}
                            label="الملاحظات"
                            type="textarea"
                            value={formData.notes}
                            onChange={(event) => setFormData({ ...formData, notes: event.target.value })}
                        />
                    </div>
                    {canEdit ? (
                        <button type="submit" className={styles.saveBtn} disabled={saving}>
                            {saving ? 'جاري الإضافة...' : 'إضافة الإقرار'}
                        </button>
                    ) : (
                        <p className={styles.readonlyNote}>وضع العرض فقط</p>
                    )}
                </form>
            </Card>

            <Card title="سجل إقرارات الذمة المالية">
                {loading ? <p>جاري التحميل...</p> : (
                    <div className={styles.tableResponsive}>
                        <table className={styles.table}>
                            <thead>
                                <tr>
                                    <th>السنة</th>
                                    <th>رقم الإقرار</th>
                                    <th>تاريخ الإقرار</th>
                                    <th>الحالة</th>
                                    <th>الملاحظات</th>
                                    {canDelete && <th>الإجراءات</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {records.length > 0 ? records.map((record) => (
                                    <tr key={record.declaration_id}>
                                        <td>{record.declaration_year}</td>
                                        <td>{record.declaration_number}</td>
                                        <td>{record.declaration_date ? new Date(record.declaration_date).toLocaleDateString('ar-EG') : '-'}</td>
                                        <td>{record.declaration_status}</td>
                                        <td>{record.notes || '-'}</td>
                                        {canDelete && (
                                            <td>
                                                <button onClick={() => handleDelete(record.declaration_id)} className={styles.delBtn}>حذف</button>
                                            </td>
                                        )}
                                    </tr>
                                )) : (
                                    <tr>
                                        <td colSpan={canDelete ? '6' : '5'} className={styles.noData}>لا توجد إقرارات مسجلة</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>
        </div>
    );
}
