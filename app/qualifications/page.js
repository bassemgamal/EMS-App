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

export default function QualificationsCoursesPage() {
    const { activeEmployee } = useEmployee();
    const { hasRole } = useAuth();
    const canEdit = hasRole(['ADMIN', 'MANAGER']);
    const canDelete = hasRole(['ADMIN']);

    const [qualRecords, setQualRecords] = useState([]);
    const [qualLoading, setQualLoading] = useState(false);
    const [qualSaving, setQualSaving] = useState(false);
    const [qualNewData, setQualNewData] = useState({
        qualification_type: '', qualification_specialization: '',
        qualification_year: '', qualification_issuer: '', qualification_level: ''
    });

    const [courseRecords, setCourseRecords] = useState([]);
    const [courseLoading, setCourseLoading] = useState(false);
    const [courseSaving, setCourseSaving] = useState(false);
    const [courseNewData, setCourseNewData] = useState({
        course_name: '', course_date: '', course_duration: '', course_organization: '', course_result: ''
    });

    const [optionsLoading, setOptionsLoading] = useState(false);
    const [referenceOptions, setReferenceOptions] = useState({
        qualification_type: [],
        qualification_specialization: [],
        qualification_issuer: [],
        qualification_level: [],
        course_name: [],
        course_organization: [],
        course_result: []
    });

    const fetchQualRecords = async () => {
        if (!activeEmployee) return;
        setQualLoading(true);
        try {
            const res = await apiFetch(`http://localhost:5001/api/details/${activeEmployee.employee_id}/qualifications`);
            const data = await res.json();
            setQualRecords(Array.isArray(data) ? data : []);
        } catch (error) { console.error('Fetch qualifications failed:', error); }
        finally { setQualLoading(false); }
    };

    const fetchCourseRecords = async () => {
        if (!activeEmployee) return;
        setCourseLoading(true);
        try {
            const res = await apiFetch(`http://localhost:5001/api/details/${activeEmployee.employee_id}/courses`);
            const data = await res.json();
            setCourseRecords(Array.isArray(data) ? data : []);
        } catch (error) { console.error('Fetch courses failed:', error); }
        finally { setCourseLoading(false); }
    };

    useEffect(() => {
        fetchQualRecords();
        fetchCourseRecords();
    }, [activeEmployee]);

    useEffect(() => {
        const categories = [
            'qualification_type', 'qualification_specialization', 'qualification_issuer', 'qualification_level',
            'course_name', 'course_organization', 'course_result'
        ];
        setOptionsLoading(true);
        Promise.all(categories.map(async category => {
            const response = await apiFetch(`${API}/api/reference-data/values?category=${category}`);
            if (!response.ok) throw new Error(`تعذر تحميل بيانات ${category}`);
            const values = await response.json();
            return [category, Array.isArray(values) ? values : []];
        }))
            .then(values => setReferenceOptions(Object.fromEntries(values)))
            .catch(error => {
                console.error('Failed to load reference options:', error);
                alert('تعذر تحميل القيم المرجعية');
            })
            .finally(() => setOptionsLoading(false));
    }, []);

    const handleAddQual = async (e) => {
        e.preventDefault();
        if (!canEdit) return;
        setQualSaving(true);
        try {
            await apiFetch(`http://localhost:5001/api/details/${activeEmployee.employee_id}/qualifications`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(qualNewData)
            });
            setQualNewData({ qualification_type: '', qualification_specialization: '', qualification_year: '', qualification_issuer: '', qualification_level: '' });
            fetchQualRecords();
        } catch (error) { console.error('Save qualification failed:', error); }
        finally { setQualSaving(false); }
    };

    const handleDeleteQual = async (id) => {
        if (!canDelete) return;
        if (!confirm('هل أنت متأكد من حذف هذا السجل؟')) return;
        try {
            await apiFetch(`http://localhost:5001/api/details/qualifications/${id}`, { method: 'DELETE' });
            fetchQualRecords();
        } catch (error) { console.error('Delete qualification failed:', error); }
    };

    const handleAddCourse = async (e) => {
        e.preventDefault();
        if (!canEdit) return;
        setCourseSaving(true);
        try {
            await apiFetch(`http://localhost:5001/api/details/${activeEmployee.employee_id}/courses`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(courseNewData)
            });
            setCourseNewData({ course_name: '', course_date: '', course_duration: '', course_organization: '', course_result: '' });
            fetchCourseRecords();
        } catch (error) { console.error('Save course failed:', error); }
        finally { setCourseSaving(false); }
    };

    const handleDeleteCourse = async (id) => {
        if (!canDelete) return;
        if (!confirm('هل أنت متأكد من حذف هذا السجل؟')) return;
        try {
            await apiFetch(`http://localhost:5001/api/details/courses/${id}`, { method: 'DELETE' });
            fetchCourseRecords();
        } catch (error) { console.error('Delete course failed:', error); }
    };

    if (!activeEmployee) return <div className={styles.container}><p>برجاء اختيار موظف أولاً.</p></div>;

    return (
        <div className={styles.container}>
            <EmployeeHeader />
            <div className={styles.layout}>
                <Card title="إضافة مؤهل">
                    <form onSubmit={handleAddQual} className={styles.grid}>
                        <FormField disabled={!canEdit || optionsLoading} label="النوع" type="select" options={referenceOptions.qualification_type.map(option => ({ label: option.label || option.value, value: option.value }))} value={qualNewData.qualification_type} onChange={(e) => setQualNewData({ ...qualNewData, qualification_type: e.target.value })} />
                        <FormField disabled={!canEdit || optionsLoading} label="التخصص" type="autocomplete" listId="qualification-specializations" options={referenceOptions.qualification_specialization.map(option => ({ label: option.label || option.value, value: option.value }))} value={qualNewData.qualification_specialization} onChange={(e) => setQualNewData({ ...qualNewData, qualification_specialization: e.target.value })} />
                        <FormField disabled={!canEdit} label="السنة" type="number" value={qualNewData.qualification_year} onChange={(e) => setQualNewData({ ...qualNewData, qualification_year: e.target.value })} />
                        <FormField disabled={!canEdit || optionsLoading} label="جهة الصدور" type="autocomplete" listId="qualification-issuers" options={referenceOptions.qualification_issuer.map(option => ({ label: option.label || option.value, value: option.value }))} value={qualNewData.qualification_issuer} onChange={(e) => setQualNewData({ ...qualNewData, qualification_issuer: e.target.value })} />
                        <FormField disabled={!canEdit || optionsLoading} label="المستوى" type="select" options={referenceOptions.qualification_level.map(option => ({ label: option.label || option.value, value: option.value }))} value={qualNewData.qualification_level} onChange={(e) => setQualNewData({ ...qualNewData, qualification_level: e.target.value })} />
                        {canEdit ? (
                            <button type="submit" className={styles.saveBtn} disabled={qualSaving}>{qualSaving ? 'جاري الإضافة...' : 'إضافة'}</button>
                        ) : (
                            <p className={styles.readonlyNote}>وضع العرض فقط</p>
                        )}
                    </form>
                </Card>
                <Card title="إضافة دورة تدريبية">
                    <form onSubmit={handleAddCourse} className={styles.grid}>
                        <FormField disabled={!canEdit || optionsLoading} label="اسم الدورة" type="autocomplete" listId="course-names" options={referenceOptions.course_name.map(option => ({ label: option.label || option.value, value: option.value }))} value={courseNewData.course_name} onChange={(e) => setCourseNewData({ ...courseNewData, course_name: e.target.value })} />
                        <FormField disabled={!canEdit} label="التاريخ" type="date" value={courseNewData.course_date} onChange={(e) => setCourseNewData({ ...courseNewData, course_date: e.target.value })} />
                        <FormField disabled={!canEdit} label="المدة" value={courseNewData.course_duration} onChange={(e) => setCourseNewData({ ...courseNewData, course_duration: e.target.value })} />
                        <FormField disabled={!canEdit || optionsLoading} label="الجهة المنظمة" type="autocomplete" listId="course-organizations" options={referenceOptions.course_organization.map(option => ({ label: option.label || option.value, value: option.value }))} value={courseNewData.course_organization} onChange={(e) => setCourseNewData({ ...courseNewData, course_organization: e.target.value })} />
                        <FormField disabled={!canEdit || optionsLoading} label="النتيجة" type="autocomplete" listId="course-results" options={referenceOptions.course_result.map(option => ({ label: option.label || option.value, value: option.value }))} value={courseNewData.course_result} onChange={(e) => setCourseNewData({ ...courseNewData, course_result: e.target.value })} />
                        {canEdit ? (
                            <button type="submit" className={styles.saveBtn} disabled={courseSaving}>{courseSaving ? 'جاري الإضافة...' : 'إضافة دورة'}</button>
                        ) : (
                            <p className={styles.readonlyNote}>وضع العرض فقط</p>
                        )}
                    </form>
                </Card>
                <Card title="قائمة المؤهلات">
                    {qualLoading ? <p>جاري التحميل...</p> : (
                        <table className={styles.table}>
                            <thead>
                                <tr><th>النوع</th><th>التخصص</th><th>السنة</th><th>المستوى</th>{canDelete && <th>الإجراءات</th>}</tr>
                            </thead>
                            <tbody>
                                {qualRecords.length > 0 ? qualRecords.map(reg => (
                                    <tr key={reg.qualification_id}>
                                        <td>{reg.qualification_type}</td>
                                        <td>{reg.qualification_specialization}</td>
                                        <td>{reg.qualification_year}</td>
                                        <td>{reg.qualification_level}</td>
                                        {canDelete && (
                                            <td>
                                                <button onClick={() => handleDeleteQual(reg.qualification_id)} className={styles.delBtn}>حذف</button>
                                            </td>
                                        )}
                                    </tr>
                                )) : (
                                    <tr><td colSpan={canDelete ? "5" : "4"} className={styles.noData}>لا يوجد سجلات مؤهلات</td></tr>
                                )}
                            </tbody>
                        </table>
                    )}
                </Card>
                <Card title="سجل الدورات">
                    {courseLoading ? <p>جاري التحميل...</p> : (
                        <table className={styles.table}>
                            <thead>
                                <tr><th>الاسم</th><th>التاريخ</th><th>المدة</th><th>النتيجة</th>{canDelete && <th>الإجراءات</th>}</tr>
                            </thead>
                            <tbody>
                                {courseRecords.length > 0 ? courseRecords.map(reg => (
                                    <tr key={reg.course_id}>
                                        <td>{reg.course_name}</td>
                                        <td>{new Date(reg.course_date).toLocaleDateString()}</td>
                                        <td>{reg.course_duration}</td>
                                        <td>{reg.course_result}</td>
                                        {canDelete && (
                                            <td>
                                                <button onClick={() => handleDeleteCourse(reg.course_id)} className={styles.delBtn}>حذف</button>
                                            </td>
                                        )}
                                    </tr>
                                )) : (
                                    <tr><td colSpan={canDelete ? "5" : "4"} className={styles.noData}>لا يوجد سجلات</td></tr>
                                )}
                            </tbody>
                        </table>
                    )}
                </Card>
            </div>
        </div>
    );
}
