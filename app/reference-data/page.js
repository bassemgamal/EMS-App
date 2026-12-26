"use client";
import { Fragment, useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/utils/api';
import Card from '@/components/Card';
import FormField from '@/components/FormField';
import Button from '@/components/Button';
import ArchivePanel from '@/components/ArchivePanel';
import styles from './page.module.css';

const API = 'http://localhost:5001';

const categoryPageMap = {
    assigned_work: 'jobDetails',
    job_title: 'jobDetails',
    work_system: 'jobDetails',
    functional_status: 'transfers',
    governorate: 'transfers',
    current_workplace: 'transfers',
    external_delegation_workplace: 'transfers',
    transfer_workplace: 'transfers',
    delegation_from_workplace: 'transfers',
    transfer_destination: 'transfers',
    transfer_from_workplace: 'transfers',
    loan_workplace: 'transfers',
    loan_from_workplace: 'transfers',
    current_governorate: 'transfers',
    internal_delegation_governorate: 'transfers',
    transfer_governorate: 'transfers',
    current_region: 'transfers',
    internal_delegation_region: 'transfers',
    transfer_region: 'transfers',
    qualitative_group: 'grades',
    qualification_type: 'qualifications',
    qualification_specialization: 'qualifications',
    qualification_issuer: 'qualifications',
    qualification_level: 'qualifications',
    course_name: 'qualifications',
    course_organization: 'qualifications',
    course_result: 'qualifications',
    evaluation_approver: 'performance',
    reward_type: 'rewards',
    penalty_type: 'rewards',
    leave_type: 'leaves'
};

const categoryPages = [
    { key: 'jobDetails', label: 'بيانات الوظيفة', color: 'jobDetailsGroup' },
    { key: 'transfers', label: 'الحالة الوظيفية', color: 'transfersGroup' },
    { key: 'grades', label: 'الدرجات الوظيفية', color: 'gradesGroup' },
    { key: 'qualifications', label: 'المؤهلات العلمية', color: 'qualificationsGroup' },
    { key: 'performance', label: 'تقييم الأداء', color: 'performanceGroup' },
    { key: 'rewards', label: 'المكافآت والجزاءات', color: 'rewardsGroup' },
    { key: 'leaves', label: 'الإجازات', color: 'leavesGroup' },
    { key: 'other', label: 'تصنيفات غير مرتبطة بصفحة', color: 'otherGroup' }
];

export default function ReferenceDataPage() {
    const { hasRole } = useAuth();
    const canManage = hasRole(['ADMIN', 'MANAGER']);

    const [categories, setCategories] = useState([]);
    const [selectedCategoryId, setSelectedCategoryId] = useState(null);
    const [values, setValues] = useState([]);
    const [loading, setLoading] = useState(false);
    const [savingCategory, setSavingCategory] = useState(false);
    const [savingValue, setSavingValue] = useState(false);
    const [deletingId, setDeletingId] = useState(null);

    const [catForm, setCatForm] = useState({ name: '', code: '' });
    const [catOpen, setCatOpen] = useState(false);

    const [valForm, setValForm] = useState({ category_id: '', value: '', label: '', is_active: 1, sort_order: 0 });
    const [editingValueId, setEditingValueId] = useState(null);
    const [valOpen, setValOpen] = useState(false);

    const selectedCategory = categories.find(c => c.id == selectedCategoryId) || null;
    const categoriesByPage = categories.reduce((groups, category) => {
        const pageKey = categoryPageMap[category.code] || 'other';
        if (!groups[pageKey]) groups[pageKey] = [];
        groups[pageKey].push(category);
        return groups;
    }, {});

    useEffect(() => {
        if (!canManage) return;
        setLoading(true);
        apiFetch(`${API}/api/reference-data/categories`)
            .then(res => {
                if (!res.ok) throw new Error('فشل تحميل التصنيفات');
                return res.json();
            })
            .then(data => setCategories(Array.isArray(data) ? data : []))
            .catch(err => alert(err.message || 'فشل تحميل التصنيفات'))
            .finally(() => setLoading(false));
    }, [canManage]);

    const loadValues = (id) => {
        setSelectedCategoryId(id);
        setValues([]);
        setLoading(true);
        apiFetch(`${API}/api/reference-data/categories/${id}/values`)
            .then(res => {
                if (!res.ok) throw new Error('فشل تحميل القيم');
                return res.json();
            })
            .then(data => setValues(Array.isArray(data) ? data : []))
            .catch(err => alert(err.message || 'فشل تحميل القيم'))
            .finally(() => setLoading(false));
    };

    const handleSaveCategory = async (e) => {
        e.preventDefault();
        if (!canManage) return;
        setSavingCategory(true);
        try {
            const res = await apiFetch(`${API}/api/reference-data/categories`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: catForm.name, code: catForm.code })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({ message: 'فشل إضافة التصنيف' }));
                throw new Error(err.message || 'فشل إضافة التصنيف');
            }
            setCatOpen(false);
            setCatForm({ name: '', code: '' });
            loadCategories();
        } catch (err) {
            alert(err.message);
        } finally {
            setSavingCategory(false);
        }
    };

    const handleSaveValue = async (e) => {
        e.preventDefault();
        if (!canManage) return;
        setSavingValue(true);
        try {
            const url = editingValueId ? `${API}/api/reference-data/values/${editingValueId}` : `${API}/api/reference-data/values`;
            const method = editingValueId ? 'PUT' : 'POST';
            const body = JSON.stringify({
                category_id: valForm.category_id,
                value: valForm.value,
                label: valForm.label,
                is_active: valForm.is_active === 1 || valForm.is_active === true || valForm.is_active === '1' ? 1 : 0,
                sort_order: Number(valForm.sort_order) || 0
            });
            const res = await apiFetch(url, { method, headers: { 'Content-Type': 'application/json' }, body });
            if (!res.ok) {
                const err = await res.json().catch(() => ({ message: 'فشل الحفظ' }));
                throw new Error(err.message || 'فشل الحفظ');
            }
            setValOpen(false);
            setEditingValueId(null);
            setValForm({ category_id: selectedCategoryId || '', value: '', label: '', is_active: 1, sort_order: 0 });
            if (selectedCategoryId) loadValues(selectedCategoryId);
        } catch (err) {
            alert(err.message);
        } finally {
            setSavingValue(false);
        }
    };

    const handleToggleValue = async (v) => {
        if (!canManage) return;
        setSavingValue(true);
        try {
            const res = await apiFetch(`${API}/api/reference-data/values/${v.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_active: v.is_active === 1 || v.is_active === true ? 0 : 1 })
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({ message: 'فشل التحديث' }));
                throw new Error(err.message || 'فشل التحديث');
            }
            if (selectedCategoryId) loadValues(selectedCategoryId);
        } catch (err) {
            alert(err.message);
        } finally {
            setSavingValue(false);
        }
    };

    const handleDeleteValue = async (id) => {
        if (!canManage) return;
        if (!confirm('هل أنت متأكد من حذف هذه القيمة؟')) return;
        setDeletingId(id);
        try {
            const res = await apiFetch(`${API}/api/reference-data/values/${id}`, { method: 'DELETE' });
            if (!res.ok) {
                const err = await res.json().catch(() => ({ message: 'فشل الحذف' }));
                throw new Error(err.message || 'فشل الحذف');
            }
            if (selectedCategoryId) loadValues(selectedCategoryId);
        } catch (err) {
            alert(err.message);
        } finally {
            setDeletingId(null);
        }
    };

    const openEditValue = (v) => {
        setEditingValueId(v.id);
        setValForm({
            category_id: v.category_id,
            value: v.value,
            label: v.label,
            is_active: v.is_active,
            sort_order: v.sort_order ?? 0
        });
        setValOpen(true);
    };

    const loadCategories = () => {
        setLoading(true);
        apiFetch(`${API}/api/reference-data/categories`)
            .then(res => {
                if (!res.ok) throw new Error('فشل تحميل التصنيفات');
                return res.json();
            })
            .then(data => setCategories(Array.isArray(data) ? data : []))
            .catch(err => alert(err.message || 'فشل تحميل التصنيفات'))
            .finally(() => setLoading(false));
    };

    if (!canManage) {
        return (
            <div className={styles.container}>
                <h1 className={styles.pageTitle}>إدارة البيانات المرجعية</h1>
                <div className={styles.alertError}>غير مصرح لك بإدارة البيانات المرجعية. هذا القسم متاح لمديري النظام والمدراء فقط.</div>
            </div>
        );
    }

    return (
        <div className={styles.container}>
            <h1 className={styles.pageTitle}>إدارة البيانات المرجعية</h1>
            <p className={styles.subtitle}>إدارة التصنيفات والقيم المرجعية المستخدمة في القوائم المنسدلة عبر النظام.</p>

            <div className={styles.grid}>
                <div className={styles.panel}>
                    <Card title="التصنيفات" actions={
                        <Button onClick={() => { setCatForm({ name: '', code: '' }); setCatOpen(true); }} variant="primary" size="sm">إضافة تصنيف</Button>
                    }>
                        {loading ? <p className={styles.loading}>جاري التحميل...</p> : (
                            categories.length === 0 ? (
                                <p className={styles.empty}>لا توجد تصنيفات. أضف تصنيفًا أولًا.</p>
                            ) : (
                                <table className={styles.table}>
                                    <thead>
                                        <tr>
                                            <th>الاسم</th>
                                            <th>الرمز</th>
                                            <th>الحالة</th>
                                            <th>الإجراءات</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {categoryPages.map(page => {
                                            const pageCategories = categoriesByPage[page.key];
                                            if (!pageCategories?.length) return null;

                                            return (
                                                <Fragment key={page.key}>
                                                    <tr className={`${styles.groupHeader} ${styles[page.color]}`}>
                                                        <th colSpan="4">{page.label}</th>
                                                    </tr>
                                                    {pageCategories.map(c => (
                                                        <tr key={c.id} className={`${styles.categoryRow} ${styles[page.color]}`}>
                                                            <td>{c.name}</td>
                                                            <td className={styles.codeCell}>{c.code}</td>
                                                            <td><span className={`${styles.badge} ${c.is_active ? styles.active : styles.inactive}`}>{c.is_active ? 'نشط' : 'معطل'}</span></td>
                                                            <td><Button onClick={() => loadValues(c.id)} variant="outline" size="sm">عرض القيم</Button></td>
                                                        </tr>
                                                    ))}
                                                </Fragment>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            )
                        )}
                        {catOpen && (
                            <div className={styles.formCard}>
                                <h3>إضافة تصنيف</h3>
                                <form onSubmit={handleSaveCategory} className={styles.form}>
                                    <FormField label="اسم التصنيف" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} required />
                                    <FormField label="رمز التصنيف (مثال: assigned_work)" value={catForm.code} onChange={(e) => setCatForm({ ...catForm, code: e.target.value })} required />
                                    <div className={styles.formActions}>
                                        <Button type="submit" variant="primary" size="md" disabled={savingCategory}>{savingCategory ? 'جاري الحفظ...' : 'حفظ التصنيف'}</Button>
                                        <Button type="button" variant="outline" size="md" onClick={() => setCatOpen(false)}>إلغاء</Button>
                                    </div>
                                </form>
                            </div>
                        )}
                    </Card>
                </div>

                <div className={styles.panel}>
                    <Card title={selectedCategory ? `قيم التصنيف: ${selectedCategory.name}` : 'اختر تصنيفًا لعرض قيمه'} actions={
                        selectedCategory ? (
                            <Button onClick={() => { setValForm({ category_id: selectedCategory.id, value: '', label: '', is_active: 1, sort_order: 0 }); setEditingValueId(null); setValOpen(true); }} variant="primary" size="sm">إضافة قيمة</Button>
                        ) : null
                    }>
                        {!selectedCategory ? (
                            <p className={styles.empty}>اختر تصنيفًا من القائمة أعلاه لعرض وإدارة قيمه.</p>
                        ) : (
                            <>
                                {loading ? <p className={styles.loading}>جاري التحميل...</p> : (
                                    values.length === 0 ? (
                                        <p className={styles.empty}>لا توجد قيم لهذا التصنيف. أضف قيمة أولًا.</p>
                                    ) : (
                                        <table className={styles.table}>
                                            <thead>
                                                <tr>
                                                    <th>القيمة</th>
                                                    <th>العنوان المعروض</th>
                                                    <th>ترتيب</th>
                                                    <th>الحالة</th>
                                                    <th>الإجراءات</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {values.map(v => (
                                                    <tr key={v.id}>
                                                        <td>{v.value}</td>
                                                        <td>{v.label}</td>
                                                        <td>{v.sort_order ?? 0}</td>
                                                        <td><span className={`${styles.badge} ${v.is_active ? styles.active : styles.inactive}`}>{v.is_active ? 'نشط' : 'معطل'}</span></td>
                                                        <td className={styles.actionsCell}>
                                                            <Button onClick={() => openEditValue(v)} variant="success" size="sm">تعديل</Button>
                                                            <Button onClick={() => handleToggleValue(v)} variant="outline" size="sm">{v.is_active ? 'تعطيل' : 'تفعيل'}</Button>
                                                            <Button onClick={() => handleDeleteValue(v.id)} variant="danger" size="sm" disabled={deletingId === v.id}>{deletingId === v.id ? 'جاري الحذف...' : 'حذف'}</Button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    )
                                )}
                                {valOpen && (
                                    <div className={styles.formCard}>
                                        <h3>{editingValueId ? 'تعديل قيمة' : 'إضافة قيمة'}</h3>
                                        <form onSubmit={handleSaveValue} className={styles.form}>
                                            <FormField label="القيمة" value={valForm.value} onChange={(e) => setValForm({ ...valForm, value: e.target.value })} required />
                                            <FormField label="العنوان المعروض" value={valForm.label} onChange={(e) => setValForm({ ...valForm, label: e.target.value })} required />
                                            <FormField label="ترتيب العرض" type="number" value={valForm.sort_order || ''} onChange={(e) => setValForm({ ...valForm, sort_order: e.target.value })} />
                                            <div className={styles.toggleRow}>
                                                <label className={styles.toggleLabel}>
                                                    <input type="checkbox" defaultChecked={valForm.is_active === 1 || valForm.is_active === true} onChange={(e) => setValForm({ ...valForm, is_active: e.target.checked ? 1 : 0 })} /> نشط
                                                </label>
                                            </div>
                                            <div className={styles.formActions}>
                                                <Button type="submit" variant="primary" size="md" disabled={savingValue}>{savingValue ? 'جاري الحفظ...' : editingValueId ? 'تعديل القيمة' : 'إضافة القيمة'}</Button>
                                                <Button type="button" variant="outline" size="md" onClick={() => setValOpen(false)}>إلغاء</Button>
                                            </div>
                                        </form>
                                    </div>
                                )}
                            </>
                        )}
                    </Card>
                </div>
            </div>

            <ArchivePanel open sourceModule="reference-data" loadOnMount={false} />
        </div>
    );
}
